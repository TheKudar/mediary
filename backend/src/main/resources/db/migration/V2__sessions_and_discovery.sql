create table spring_session (
    primary_id char(36) primary key, session_id char(36) not null unique,
    creation_time bigint not null, last_access_time bigint not null,
    max_inactive_interval integer not null, expiry_time bigint not null,
    principal_name varchar(100)
);
create index spring_session_expiry on spring_session(expiry_time);
create index spring_session_principal on spring_session(principal_name);
create table spring_session_attributes (
    session_primary_id char(36) references spring_session on delete cascade,
    attribute_name varchar(200) not null, attribute_bytes bytea not null,
    primary key(session_primary_id, attribute_name)
);
alter table asset add column captions_en text;
alter table asset add column translation_retry_after timestamptz;
create view published_clip as
select a.id, a.owner, a.captions_ru, c as metadata,
       to_tsvector('russian', concat_ws(' ', c->>'title', c->>'category', c->>'tags',
                                       c->>'author', left(a.captions_ru, 100000))) as content
from asset a join member m on a.owner=m.id
cross join lateral jsonb_array_elements(m.doc->'clips') c
where not a.retired and c->>'id'=a.id::text;
