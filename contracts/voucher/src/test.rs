use super::*;
use soroban_sdk::testutils::{Address as _, Ledger};
use soroban_sdk::{token, Address, Bytes, Env};

fn setup() -> (Env, OrbitVoucherClient<'static>, Address, Address, Address) {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(1_700_000_000);
    let admin = Address::generate(&env);
    let sender = Address::generate(&env);
    let recipient = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(admin.clone());
    let token_addr = sac.address();
    token::StellarAssetClient::new(&env, &token_addr).mint(&sender, &1_000_000);
    let contract_id = env.register(OrbitVoucher, ());
    let client = OrbitVoucherClient::new(&env, &contract_id);
    client.init(&token_addr);
    (env, client, token_addr, sender, recipient)
}

fn secret_and_hash(env: &Env) -> (Bytes, BytesN<32>) {
    let secret = Bytes::from_array(env, &[7u8; 16]);
    let hash: BytesN<32> = env.crypto().sha256(&secret).into();
    (secret, hash)
}

#[test]
fn create_and_redeem() {
    let (env, client, token_addr, sender, recipient) = setup();
    let (secret, hash) = secret_and_hash(&env);
    let id = client.create_voucher(&sender, &hash, &50_000, &(1_700_000_000 + 3600));
    let v = client.get_voucher(&id);
    assert_eq!(v.amount, 50_000);
    assert_eq!(v.status, Status::Active);
    assert_eq!(token::Client::new(&env, &token_addr).balance(&sender), 950_000);

    let redeemed_id = client.redeem(&secret, &recipient);
    assert_eq!(redeemed_id, id);
    assert_eq!(token::Client::new(&env, &token_addr).balance(&recipient), 50_000);
    assert_eq!(client.get_voucher(&id).status, Status::Redeemed);
}

#[test]
fn double_spend_rejected() {
    let (env, client, _t, sender, recipient) = setup();
    let (secret, hash) = secret_and_hash(&env);
    client.create_voucher(&sender, &hash, &10_000, &(1_700_000_000 + 3600));
    client.redeem(&secret, &recipient);
    let err = client.try_redeem(&secret, &recipient);
    assert!(err.is_err());
}

#[test]
fn wrong_secret_rejected() {
    let (env, client, _t, sender, recipient) = setup();
    let (_secret, hash) = secret_and_hash(&env);
    client.create_voucher(&sender, &hash, &10_000, &(1_700_000_000 + 3600));
    let bad = Bytes::from_array(&env, &[9u8; 16]);
    assert!(client.try_redeem(&bad, &recipient).is_err());
}

#[test]
fn refund_after_expiry_only() {
    let (env, client, token_addr, sender, _r) = setup();
    let (_secret, hash) = secret_and_hash(&env);
    let expiry = 1_700_000_000 + 3600;
    let id = client.create_voucher(&sender, &hash, &25_000, &expiry);
    // Too early.
    assert!(client.try_refund(&id).is_err());
    env.ledger().set_timestamp(expiry + 1);
    client.refund(&id);
    assert_eq!(token::Client::new(&env, &token_addr).balance(&sender), 1_000_000);
    assert_eq!(client.get_voucher(&id).status, Status::Refunded);
}

#[test]
fn redeem_after_expiry_rejected() {
    let (env, client, _t, sender, recipient) = setup();
    let (secret, hash) = secret_and_hash(&env);
    let expiry = 1_700_000_000 + 3600;
    client.create_voucher(&sender, &hash, &10_000, &expiry);
    env.ledger().set_timestamp(expiry + 1);
    assert!(client.try_redeem(&secret, &recipient).is_err());
}

#[test]
fn duplicate_hash_rejected() {
    let (env, client, _t, sender, _r) = setup();
    let (_secret, hash) = secret_and_hash(&env);
    client.create_voucher(&sender, &hash, &10_000, &(1_700_000_000 + 3600));
    assert!(client
        .try_create_voucher(&sender, &hash, &10_000, &(1_700_000_000 + 3600))
        .is_err());
}
