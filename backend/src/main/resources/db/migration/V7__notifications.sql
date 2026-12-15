alter table notice
    add column kind text not null default 'legacy',
    add column actor uuid references member on delete set null,
    add column video bigint,
    add column read_at timestamptz;
create index notice_inbox on notice(recipient, created desc, id desc);
create index notice_unread on notice(recipient) where read_at is null;
alter table member add column last_notified_stream text;
alter table asset add column ready_notified boolean not null default false;
update asset set ready_notified=true where status='ready';
create index unannounced_asset on asset(id) where status='ready' and not ready_notified;

create table notice_settings (
    recipient uuid primary key references member on delete cascade,
    preferences jsonb not null default '{}',
    revision bigint not null default 1
);

create table push_identity (
    singleton boolean primary key default true check(singleton),
    public_key text not null,
    private_key text not null
);
create table push_device (
    id uuid primary key,
    recipient uuid not null references member on delete cascade,
    session_hash text not null,
    endpoint text not null unique,
    p256dh text not null,
    auth text not null
);
create index push_device_recipient on push_device(recipient);
create table push_job (
    notice_id uuid references notice on delete cascade,
    device_id uuid references push_device on delete cascade,
    attempts int not null default 0,
    due timestamptz not null default now(),
    primary key(notice_id,device_id)
);
create index push_job_due on push_job(due);
