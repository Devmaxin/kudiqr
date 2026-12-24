use super::*;
use soroban_sdk::testutils::{Address as _, Ledger};
use soroban_sdk::{token, Address, Bytes, Env};

const NOW: u64 = 1_700_000_000;

fn setup_uninitialized() -> (
    Env,
    OrbitVoucherClient<'static>,
    Address,
    Address,
    Address,
) {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(NOW);
    let admin = Address::generate(&env);
    let sender = Address::generate(&env);
    let recipient = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(admin.clone());
    let token_addr = sac.address();
    token::StellarAssetClient::new(&env, &token_addr).mint(&sender, &1_000_000);
    let contract_id = env.register(OrbitVoucher, ());
    let client = OrbitVoucherClient::new(&env, &contract_id);
    (env, client, token_addr, sender, recipient)
}

fn setup() -> (Env, OrbitVoucherClient<'static>, Address, Address, Address) {
    let (env, client, token_addr, sender, recipient) = setup_uninitialized();
    client.init(&token_addr);
    (env, client, token_addr, sender, recipient)
}

fn secret_and_hash_with_seed(env: &Env, seed: u8) -> (Bytes, BytesN<32>) {
    let secret = Bytes::from_array(env, &[seed; 16]);
    let hash: BytesN<32> = env.crypto().sha256(&secret).into();
    (secret, hash)
}

fn secret_and_hash(env: &Env) -> (Bytes, BytesN<32>) {
    secret_and_hash_with_seed(env, 7)
}

fn balance(env: &Env, token_addr: &Address, addr: &Address) -> i128 {
    token::Client::new(env, token_addr).balance(addr)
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

#[test]
fn zero_amount_rejected() {
    let (env, client, token_addr, sender, _r) = setup();
    let (_secret, hash) = secret_and_hash(&env);
    assert_eq!(
        client.try_create_voucher(&sender, &hash, &0, &(NOW + 3600)),
        Err(Ok(Error::InvalidAmount))
    );
    // No funds moved and the hash was not consumed: a valid create still works.
    assert_eq!(balance(&env, &token_addr, &sender), 1_000_000);
    let id = client.create_voucher(&sender, &hash, &10_000, &(NOW + 3600));
    assert_eq!(client.get_voucher(&id).amount, 10_000);
}

#[test]
fn negative_amount_rejected() {
    let (env, client, token_addr, sender, _r) = setup();
    let (_secret, hash) = secret_and_hash(&env);
    assert_eq!(
        client.try_create_voucher(&sender, &hash, &-1, &(NOW + 3600)),
        Err(Ok(Error::InvalidAmount))
    );
    assert_eq!(
        client.try_create_voucher(&sender, &hash, &i128::MIN, &(NOW + 3600)),
        Err(Ok(Error::InvalidAmount))
    );
    assert_eq!(balance(&env, &token_addr, &sender), 1_000_000);
}

#[test]
fn past_expiry_rejected() {
    let (env, client, token_addr, sender, _r) = setup();
    let (_secret, hash) = secret_and_hash(&env);
    assert_eq!(
        client.try_create_voucher(&sender, &hash, &10_000, &(NOW - 1)),
        Err(Ok(Error::InvalidExpiry))
    );
    assert_eq!(
        client.try_create_voucher(&sender, &hash, &10_000, &0),
        Err(Ok(Error::InvalidExpiry))
    );
    // No funds moved and the hash was not consumed.
    assert_eq!(balance(&env, &token_addr, &sender), 1_000_000);
    let id = client.create_voucher(&sender, &hash, &10_000, &(NOW + 3600));
    assert_eq!(client.get_voucher(&id).status, Status::Active);
}

#[test]
fn refund_redeemed_rejected() {
    let (env, client, token_addr, sender, recipient) = setup();
    let (secret, hash) = secret_and_hash(&env);
    let expiry = NOW + 3600;
    let id = client.create_voucher(&sender, &hash, &10_000, &expiry);
    client.redeem(&secret, &recipient);
    // Even after expiry, a redeemed voucher cannot be refunded.
    env.ledger().set_timestamp(expiry + 1);
    assert_eq!(client.try_refund(&id), Err(Ok(Error::AlreadySpent)));
    assert_eq!(client.get_voucher(&id).status, Status::Redeemed);
    assert_eq!(balance(&env, &token_addr, &sender), 990_000);
    assert_eq!(balance(&env, &token_addr, &recipient), 10_000);
}

#[test]
fn double_refund_rejected() {
    let (env, client, token_addr, sender, _r) = setup();
    let (_secret, hash) = secret_and_hash(&env);
    let expiry = NOW + 3600;
    let id = client.create_voucher(&sender, &hash, &10_000, &expiry);
    env.ledger().set_timestamp(expiry + 1);
    client.refund(&id);
    assert_eq!(balance(&env, &token_addr, &sender), 1_000_000);
    assert_eq!(client.try_refund(&id), Err(Ok(Error::AlreadyRefunded)));
    // Sender was repaid exactly once.
    assert_eq!(balance(&env, &token_addr, &sender), 1_000_000);
    assert_eq!(client.get_voucher(&id).status, Status::Refunded);
}

#[test]
fn redeem_refunded_rejected() {
    let (env, client, token_addr, sender, recipient) = setup();
    let (secret, hash) = secret_and_hash(&env);
    let expiry = NOW + 3600;
    let id = client.create_voucher(&sender, &hash, &10_000, &expiry);
    env.ledger().set_timestamp(expiry + 1);
    client.refund(&id);
    assert_eq!(
        client.try_redeem(&secret, &recipient),
        Err(Ok(Error::AlreadyRefunded))
    );
    assert_eq!(balance(&env, &token_addr, &recipient), 0);
    assert_eq!(balance(&env, &token_addr, &sender), 1_000_000);
    assert_eq!(client.get_voucher(&id).status, Status::Refunded);
}

#[test]
fn get_voucher_not_found() {
    let (env, client, _t, sender, _r) = setup();
    // Nothing created yet.
    assert_eq!(client.try_get_voucher(&0), Err(Ok(Error::VoucherNotFound)));
    assert_eq!(
        client.try_get_voucher(&999),
        Err(Ok(Error::VoucherNotFound))
    );
    // A gap past the only existing voucher is still not found.
    let (_secret, hash) = secret_and_hash(&env);
    let id = client.create_voucher(&sender, &hash, &10_000, &(NOW + 3600));
    assert_eq!(
        client.try_get_voucher(&(id + 1)),
        Err(Ok(Error::VoucherNotFound))
    );
    assert_eq!(
        client.try_refund(&999),
        Err(Ok(Error::VoucherNotFound))
    );
}

#[test]
fn get_by_hash_found_and_not_found() {
    let (env, client, _t, sender, recipient) = setup();
    let (secret, hash) = secret_and_hash(&env);
    let expiry = NOW + 3600;
    let id = client.create_voucher(&sender, &hash, &42_000, &expiry);

    let v = client.get_by_hash(&hash);
    assert_eq!(v, client.get_voucher(&id));
    assert_eq!(v.sender, sender);
    assert_eq!(v.hash, hash);
    assert_eq!(v.amount, 42_000);
    assert_eq!(v.expiry, expiry);
    assert_eq!(v.status, Status::Active);
    assert_eq!(v.recipient, None);

    // Unknown hash (never used to create a voucher).
    let (_other_secret, other_hash) = secret_and_hash_with_seed(&env, 42);
    assert_eq!(
        client.try_get_by_hash(&other_hash),
        Err(Ok(Error::VoucherNotFound))
    );

    // Lookup reflects later state changes.
    client.redeem(&secret, &recipient);
    let v = client.get_by_hash(&hash);
    assert_eq!(v.status, Status::Redeemed);
    assert_eq!(v.recipient, Some(recipient));
}

#[test]
fn init_twice_rejected() {
    let (env, client, token_addr, _s, _r) = setup();
    assert_eq!(client.try_init(&token_addr), Err(Ok(Error::AlreadyInitialized)));
    // A different token cannot replace the original either.
    let other_admin = Address::generate(&env);
    let other_token = env
        .register_stellar_asset_contract_v2(other_admin)
        .address();
    assert_eq!(
        client.try_init(&other_token),
        Err(Ok(Error::AlreadyInitialized))
    );
    assert_eq!(client.token(), token_addr);
}

#[test]
fn token_returns_initialized_token() {
    let (_env, client, token_addr, _s, _r) = setup();
    assert_eq!(client.token(), token_addr);
}

#[test]
fn token_before_init_rejected() {
    let (_env, client, token_addr, _s, _r) = setup_uninitialized();
    assert_eq!(client.try_token(), Err(Ok(Error::NotInitialized)));
    // init then makes token() available.
    client.init(&token_addr);
    assert_eq!(client.token(), token_addr);
}

#[test]
fn multiple_vouchers_independent() {
    let (env, client, token_addr, sender, recipient) = setup();
    let (secret_a, hash_a) = secret_and_hash_with_seed(&env, 1);
    let (secret_b, hash_b) = secret_and_hash_with_seed(&env, 2);
    let (secret_c, hash_c) = secret_and_hash_with_seed(&env, 3);
    let _ = secret_a;
    let id_a = client.create_voucher(&sender, &hash_a, &10_000, &(NOW + 3600));
    let id_b = client.create_voucher(&sender, &hash_b, &20_000, &(NOW + 7200));
    let id_c = client.create_voucher(&sender, &hash_c, &30_000, &(NOW + 10_800));
    assert_eq!((id_a, id_b, id_c), (0, 1, 2));
    assert_eq!(balance(&env, &token_addr, &sender), 940_000);

    // Redeeming B leaves A and C untouched.
    assert_eq!(client.redeem(&secret_b, &recipient), id_b);
    assert_eq!(client.get_voucher(&id_a).status, Status::Active);
    assert_eq!(client.get_voucher(&id_b).status, Status::Redeemed);
    assert_eq!(client.get_voucher(&id_c).status, Status::Active);
    assert_eq!(balance(&env, &token_addr, &recipient), 20_000);

    // A expires and is refunded; C (later expiry) is still redeemable.
    env.ledger().set_timestamp(NOW + 3601);
    client.refund(&id_a);
    assert_eq!(client.get_voucher(&id_a).status, Status::Refunded);
    assert_eq!(client.get_voucher(&id_c).status, Status::Active);
    assert_eq!(client.redeem(&secret_c, &recipient), id_c);
    assert_eq!(client.get_voucher(&id_c).status, Status::Redeemed);

    // Sender paid out B + C, got A back; recipient holds B + C.
    assert_eq!(balance(&env, &token_addr, &sender), 950_000);
    assert_eq!(balance(&env, &token_addr, &recipient), 50_000);
}

#[test]
fn exact_expiry_boundary() {
    let (env, client, token_addr, sender, recipient) = setup();
    // Creating with expiry == now is already too late (expiry must be > now),
    // while expiry == now + 1 is accepted.
    let (_s0, hash0) = secret_and_hash_with_seed(&env, 10);
    assert_eq!(
        client.try_create_voucher(&sender, &hash0, &10_000, &NOW),
        Err(Ok(Error::InvalidExpiry))
    );
    let (secret_soon, hash_soon) = secret_and_hash_with_seed(&env, 11);
    let soon_id = client.create_voucher(&sender, &hash_soon, &5_000, &(NOW + 1));

    // Three vouchers sharing one expiry probe each side of the boundary.
    let expiry = NOW + 3600;
    let (secret_a, hash_a) = secret_and_hash_with_seed(&env, 12);
    let (_secret_b, hash_b) = secret_and_hash_with_seed(&env, 13);
    let (secret_c, hash_c) = secret_and_hash_with_seed(&env, 14);
    let id_a = client.create_voucher(&sender, &hash_a, &10_000, &expiry);
    let id_b = client.create_voucher(&sender, &hash_b, &10_000, &expiry);
    let id_c = client.create_voucher(&sender, &hash_c, &10_000, &expiry);

    env.ledger().set_timestamp(NOW + 1);
    // At timestamp == expiry the voucher is still redeemable.
    assert_eq!(client.redeem(&secret_soon, &recipient), soon_id);

    env.ledger().set_timestamp(expiry);
    // At exactly expiry: redeem still succeeds, refund is still too early.
    assert_eq!(client.redeem(&secret_a, &recipient), id_a);
    assert_eq!(client.try_refund(&id_b), Err(Ok(Error::NotExpired)));

    env.ledger().set_timestamp(expiry + 1);
    // One second past expiry: refund succeeds, redeem is expired.
    client.refund(&id_b);
    assert_eq!(
        client.try_redeem(&secret_c, &recipient),
        Err(Ok(Error::Expired))
    );
    assert_eq!(client.get_voucher(&id_c).status, Status::Active);
    assert_eq!(balance(&env, &token_addr, &recipient), 15_000);
}
