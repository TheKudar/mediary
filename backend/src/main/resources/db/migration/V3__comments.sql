create table video_comment (
    author uuid references member not null,
    key text not null,
    video_id bigint not null,
    body text not null,
    created timestamptz not null default now(),
    primary key (author, key)
);
create index video_comment_video on video_comment(video_id, created);
insert into video_comment(author,key,video_id,body)
select m.id,c->>'key',(c->>'id')::bigint,c->>'text' from member m
cross join lateral jsonb_array_elements(m.doc->'comments') c
on conflict do nothing;
