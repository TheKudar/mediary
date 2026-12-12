create table live_viewer (
    channel uuid not null references member(id) on delete cascade,
    broadcast_start text not null,
    viewer text not null,
    last_seen timestamptz not null default now(),
    primary key (channel, broadcast_start, viewer)
);

create index live_viewer_last_seen on live_viewer(last_seen);
