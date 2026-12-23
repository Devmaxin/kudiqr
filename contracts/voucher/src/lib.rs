#![no_std]
//! OrbitVoucher — offline-first payment vouchers on Stellar.
//!
//! A sender locks tokens in this contract against `sha256(secret)`. The secret
//! (as a short code / QR) can be handed over with no internet at all — paper,
//! SMS, Bluetooth. Whoever holds the secret redeems online later; the contract
//! verifies the hash, pays out, and marks the voucher spent (no double-spend).
//! If nobody redeems before expiry, the sender refunds.

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, symbol_short, token, Address, Bytes,
    BytesN, Env,
};

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    NotInitialized = 1,
    AlreadyInitialized = 2,
    InvalidAmount = 3,
    InvalidExpiry = 4,
    VoucherNotFound = 5,
    AlreadySpent = 6,
    AlreadyRefunded = 7,
    Expired = 8,
    NotExpired = 9,
    WrongSecret = 10,
    HashAlreadyUsed = 11,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum Status {
    Active,
    Redeemed,
    Refunded,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Voucher {
    pub sender: Address,
    pub hash: BytesN<32>,
    pub amount: i128,
    pub expiry: u64,
    pub status: Status,
    pub recipient: Option<Address>,
}

#[contracttype]
pub enum DataKey {
    Token,
    NextId,
    Voucher(u64),
    HashIndex(BytesN<32>),
}

#[contract]
pub struct OrbitVoucher;

#[contractimpl]
impl OrbitVoucher {
    /// One-time setup: which token (SAC) vouchers are denominated in.
    pub fn init(env: Env, token: Address) -> Result<(), Error> {
        if env.storage().instance().has(&DataKey::Token) {
            return Err(Error::AlreadyInitialized);
        }
        env.storage().instance().set(&DataKey::Token, &token);
        env.storage().instance().set(&DataKey::NextId, &0u64);
        Ok(())
    }

    pub fn token(env: Env) -> Result<Address, Error> {
        env.storage()
            .instance()
            .get(&DataKey::Token)
            .ok_or(Error::NotInitialized)
    }

    /// Lock `amount` against `hash = sha256(secret)` until `expiry` (unix secs).
    /// Returns the voucher id. The secret itself never touches the chain here.
    pub fn create_voucher(
        env: Env,
        sender: Address,
        hash: BytesN<32>,
        amount: i128,
        expiry: u64,
    ) -> Result<u64, Error> {
        sender.require_auth();
        if amount <= 0 {
            return Err(Error::InvalidAmount);
        }
        if expiry <= env.ledger().timestamp() {
            return Err(Error::InvalidExpiry);
        }
        if env.storage().persistent().has(&DataKey::HashIndex(hash.clone())) {
            return Err(Error::HashAlreadyUsed);
        }
        let token_addr = Self::token(env.clone())?;
        token::Client::new(&env, &token_addr).transfer(
            &sender,
            &env.current_contract_address(),
            &amount,
        );

        let id: u64 = env.storage().instance().get(&DataKey::NextId).unwrap_or(0);
        env.storage().instance().set(&DataKey::NextId, &(id + 1));
        let voucher = Voucher {
            sender: sender.clone(),
            hash: hash.clone(),
            amount,
            expiry,
            status: Status::Active,
            recipient: None,
        };
        env.storage().persistent().set(&DataKey::Voucher(id), &voucher);
        env.storage().persistent().set(&DataKey::HashIndex(hash), &id);
        env.events()
            .publish((symbol_short!("created"), id), (sender, amount, expiry));
        Ok(id)
    }

    /// Redeem by revealing the secret. Bearer instrument: whoever holds the
    /// secret chooses the recipient — exactly like cash, but double-spend proof.
    pub fn redeem(env: Env, secret: Bytes, recipient: Address) -> Result<u64, Error> {
        let hash: BytesN<32> = env.crypto().sha256(&secret).into();
        let id: u64 = env
            .storage()
            .persistent()
            .get(&DataKey::HashIndex(hash.clone()))
            .ok_or(Error::WrongSecret)?;
        let mut voucher: Voucher = env
            .storage()
            .persistent()
            .get(&DataKey::Voucher(id))
            .ok_or(Error::VoucherNotFound)?;
        match voucher.status {
            Status::Redeemed => return Err(Error::AlreadySpent),
            Status::Refunded => return Err(Error::AlreadyRefunded),
            Status::Active => {}
        }
        if env.ledger().timestamp() > voucher.expiry {
            return Err(Error::Expired);
        }
        // Effects before interaction: mark spent first.
        voucher.status = Status::Redeemed;
        voucher.recipient = Some(recipient.clone());
        env.storage().persistent().set(&DataKey::Voucher(id), &voucher);

        let token_addr = Self::token(env.clone())?;
        token::Client::new(&env, &token_addr).transfer(
            &env.current_contract_address(),
            &recipient,
            &voucher.amount,
        );
        env.events()
            .publish((symbol_short!("redeemed"), id), (recipient, voucher.amount));
        Ok(id)
    }

    /// Sender reclaims funds after expiry if the voucher was never redeemed.
    pub fn refund(env: Env, id: u64) -> Result<(), Error> {
        let mut voucher: Voucher = env
            .storage()
            .persistent()
            .get(&DataKey::Voucher(id))
            .ok_or(Error::VoucherNotFound)?;
        voucher.sender.require_auth();
        match voucher.status {
            Status::Redeemed => return Err(Error::AlreadySpent),
            Status::Refunded => return Err(Error::AlreadyRefunded),
            Status::Active => {}
        }
        if env.ledger().timestamp() <= voucher.expiry {
            return Err(Error::NotExpired);
        }
        voucher.status = Status::Refunded;
        env.storage().persistent().set(&DataKey::Voucher(id), &voucher);

        let token_addr = Self::token(env.clone())?;
        token::Client::new(&env, &token_addr).transfer(
            &env.current_contract_address(),
            &voucher.sender,
            &voucher.amount,
        );
        env.events()
            .publish((symbol_short!("refunded"), id), voucher.amount);
        Ok(())
    }

    pub fn get_voucher(env: Env, id: u64) -> Result<Voucher, Error> {
        env.storage()
            .persistent()
            .get(&DataKey::Voucher(id))
            .ok_or(Error::VoucherNotFound)
    }

    /// Look up a voucher by its hash (lets a recipient check value before redeeming).
    pub fn get_by_hash(env: Env, hash: BytesN<32>) -> Result<Voucher, Error> {
        let id: u64 = env
            .storage()
            .persistent()
            .get(&DataKey::HashIndex(hash))
            .ok_or(Error::VoucherNotFound)?;
        Self::get_voucher(env, id)
    }
}

#[cfg(test)]
mod test;
