CREATE SCHEMA v8;
SET search_path=v8,public;
CREATE TABLE accounts(
 id int generated always as identity primary key, username varchar(60) unique not null,
 name text not null, role text not null check(role in ('manager','warehouse','accountant')),
 password_hash text not null, active boolean not null default true, version int not null default 1);
CREATE TABLE items(
 id int generated always as identity primary key, kind char(1) not null check(kind in ('p','m')),
 code varchar(50) not null, name varchar(200) not null, unit varchar(40) not null, spec text,
 minimum numeric(18,6) not null default 0 check(minimum>=0),
 price numeric(22,6) not null default 0 check(price>=0),
 check(kind='m' or nullif(trim(spec),'') is not null));
CREATE UNIQUE INDEX item_codes ON items(kind,upper(code));
CREATE TABLE bom(product int references items on delete cascade, mid int references items,
 qty numeric(18,6) not null check(qty>0),primary key(product,mid),check(product<>mid));
CREATE TABLE periods(period varchar(7) primary key check(period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),closed_by int references accounts,closed_at timestamptz);
CREATE TABLE plans(
 id int generated always as identity primary key,code varchar(50) not null,
 product int not null references items,qty int not null check(qty>0),actual int not null default 0 check(actual between 0 and qty),
 starts date not null,ends date not null check(ends>=starts),period varchar(7) not null references periods,
 state text not null default 'Chưa thực hiện' check(state in ('Chưa thực hiện','Đang thực hiện','Hoàn thành')),note text,
 check((state='Hoàn thành')=(actual=qty)),check(state<>'Chưa thực hiện' or actual=0),check(to_char(starts,'YYYY-MM')=period),unique(id,period));
CREATE UNIQUE INDEX plan_codes ON plans(upper(code));
CREATE TABLE plan_bom(plan int references plans on delete cascade,mid int references items,qty numeric(18,6) not null check(qty>0),primary key(plan,mid));
CREATE TABLE documents(
 id int generated always as identity primary key,kind text not null check(kind in ('receipts','issues','checks')),
 code varchar(50) not null,day date not null,supplier text,recipient text,location text,plan int references plans,
 state text not null default 'draft' check(state in ('draft','confirmed','cancelled')),
 author int not null references accounts,created timestamptz not null default now(),confirmed_by int references accounts,confirmed_at timestamptz,
 check((state='confirmed')=(confirmed_at is not null and confirmed_by is not null)),
 check(nullif(trim(case kind when 'receipts' then supplier when 'issues' then recipient else location end),'') is not null));
CREATE UNIQUE INDEX document_codes ON documents(kind,upper(code));
CREATE TABLE lines(
 id int generated always as identity primary key,doc int not null references documents,item int not null references items,
 qty numeric(18,6) not null check(qty>=0),price numeric(22,6) not null default 0 check(price>=0),
 book numeric(18,6) check(book>=0),reason text,unique(doc,item),
 check(book is not null or qty>0),check(book is null or qty=book or nullif(trim(reason),'') is not null));
CREATE INDEX lines_by_item ON lines(item);
CREATE VIEW movements AS SELECT d.id,d.kind,d.day,d.created,l.item,
 case d.kind when 'issues' then -l.qty when 'checks' then l.qty-l.book else l.qty end delta
 from documents d join lines l on d.id=l.doc where d.state='confirmed';
CREATE VIEW stock AS SELECT i.id,coalesce(sum(m.delta),0) qty from items i left join movements m on i.id=m.item group by i.id;
CREATE TABLE costs(
 id int generated always as identity primary key,code varchar(50) not null,type text not null check(type in ('material','labor','overhead')),
 name varchar(200) not null,period varchar(7) not null references periods,plan int,day date not null,qty numeric(18,6) not null check(qty>0),
 price numeric(22,6) not null check(price>=0),amount numeric generated always as (round(qty*price,2)) stored,
 mid int references items,source int unique references lines,department text,basis text check(basis in ('direct','hours','output')),
 foreign key(plan,period) references plans(id,period),
 check(to_char(day,'YYYY-MM')=period),check(type='overhead' or plan is not null),
 check((type='material')=(mid is not null)),check(type='material' or source is null),
 check(type<>'labor' or nullif(trim(department),'') is not null),
 check(type<>'overhead' or (basis is not null and (plan is null)=(basis<>'direct') and qty=1)));
CREATE UNIQUE INDEX cost_codes ON costs(upper(code));
CREATE TABLE plan_costs(
 plan int primary key,period varchar(7) not null,foreign key(plan,period) references plans(id,period),
 qty int not null check(qty>0),material numeric not null,labor numeric not null,overhead numeric not null,
 total numeric generated always as (material+labor+overhead) stored,
 unit numeric generated always as (round((material+labor+overhead)/qty,6)) stored,
 calculated_by int not null references accounts,created timestamptz not null default now());
CREATE TABLE reports(id int generated always as identity primary key,plan_code text not null,period varchar(7) not null references periods,
 data jsonb not null,author int not null references accounts,created timestamptz not null default now());
CREATE TABLE audit(id bigint generated always as identity primary key,actor int not null references accounts,action text not null,entity_id int,created timestamptz not null default now());
CREATE TABLE revision(id int primary key check(id=1),version bigint not null);
INSERT INTO revision VALUES(1,0);
CREATE VIEW allocations AS
 WITH weights AS (
 select c.id,c.amount,p.id plan,case c.basis when 'direct' then 1 when 'output' then p.qty
 else coalesce((select sum(qty) from costs where type='labor' and plan=p.id),0) end weight
 from costs c join plans p on p.period=c.period and (c.plan is null or c.plan=p.id) where c.type='overhead'
 ), shares AS (
 select *,sum(weight) over(partition by id) denominator,sum(weight) over(partition by id order by plan) cumulative from weights where weight>0)
 select id,plan,weight,denominator,round(amount*cumulative/denominator,2)-round(amount*(cumulative-weight)/denominator,2) amount from shares;
