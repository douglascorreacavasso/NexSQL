'use strict';
const assert=require('node:assert/strict'),{NexOrganizador:O,NexDireta:D}=require('./carregar');
const cases=[
 ['SELECT a,b FROM t WHERE a=1 AND b BETWEEN 2 AND 3 ORDER BY a','sqlserver'],
 ['select a,(select max(b) from t2 where t2.a=t.a) b from t','sqlserver'],
 ["SELECT N'a\n b', [From], [CaseSensitive], @P_STATUS FROM [My Table] -- preserve  \nWHERE x=1",'sqlserver'],
 ["SELECT 'C:\\', 'O''Reilly', 0xABC, -1.2e-3, @@ROWCOUNT FROM #TEMP",'sqlserver'],
 [';WITH a AS (SELECT id,x FROM t), b AS (SELECT id FROM a) SELECT a.id,b.id FROM a LEFT JOIN b ON b.id=a.id','sqlserver'],
 ['SELECT ROW_NUMBER() OVER(PARTITION BY id ORDER BY dt), COUNT(*) FROM t GROUP BY id,dt','sqlserver'],
 ["SELECT X.id, CASE WHEN X.status IS NULL THEN 'NÃO ENVIADO' ELSE 'ENVIADO' END AS Status FROM t X",'sqlserver'],
 ["SELECT a,b FROM t WHERE dt BETWEEN {d '2026-01-01'} AND {d '2026-11-23'} AND x=0",'sqlserver'],
 ['SELECT a, /* nested /* INNER */ comment */ b FROM t','sqlserver'],
 ['SELECT a,b FROM t UNION ALL SELECT c,d FROM u','sqlserver'],
 ["SELECT 'a\\'b', `MixedCase`, id FROM t # comment\nWHERE id=1",'mysql'],
 ['SELECT a--b,c FROM t','mysql'],
 ["SELECT $$a,b\nFROM x$$, id FROM t WHERE id=1",'postgresql'],
 ['SELECT a,b FROM t WHERE a IN (SELECT id FROM t2 WHERE z=1) AND b=2','sqlserver'],
 ['SELECT DISTINCT a,b FROM t ORDER BY a','sqlserver'],
 ['SELECT TOP (10) a,b FROM t ORDER BY a','sqlserver'],
 ['SELECT a, b FROM t\r\nWHERE a=1\r\nAND b=2','sqlserver'],
 ['SELECT @P_STATUS = C.CBR_STATUS, @P_CASE = CASE WHEN C.CBR_STATUS IS NULL THEN N\'NÃO ENVIADO\' ELSE N\'ENVIADO\' END FROM t C','sqlserver'],
 ['SELECT a, b FROM t CROSS APPLY (SELECT x,y FROM z) C','sqlserver'],
 ['SELECT a::int,b FROM t WHERE x->>\'key\'=\'v\'','postgresql'],
 ['SELECT a,b FROM t WHERE c = N\'a  b\' AND d = 0','sqlserver'],
 ['SELECT a, "MixedCase", b FROM t','sqlserver'],
];
let checks=0;
for(const [s,d] of cases){const r=O.organize(s,d);assert.equal(O.fingerprint(s,d),O.fingerprint(r.sql,d));assert.equal(O.organize(r.sql,d).sql,r.sql);checks+=2;}
assert.match(O.organize(cases[0][0]).sql,/SELECT\n    a,\n    b\nFROM/);checks++;
const vb=D.encode(cases[17][0],'Querry'),formatted=O.organize(vb);assert.match(formatted.code,/^Querry = ""\nQuerry = Querry \+/);assert.equal(O.fingerprint(D.decode(vb).sql),O.fingerprint(D.decode(formatted.code).sql));checks+=2;
for(const s of ["SELECT 'broken",'SELECT a /* broken','SELECT 1\nGO 2\nSELECT 2','Querry = ""\nOther = Other + "SELECT 1"','Querry = ""\nQuerry = Other + "SELECT 1"','Querry = ""','DELETE FROM a','']){assert.throws(()=>O.organize(s));checks++;}
assert.throws(()=>D.encode("SELECT 'a\nb'",'Querry'));assert.throws(()=>D.encode('SELECT a -- comment\nFROM t','Querry'));assert.equal(D.decode("SELECT 'Querry = Querry + \"abc\"'").variable,null);checks+=3;
// Deterministic combinations. Static token preservation, not SQL execution.
for(let i=0;i<1000;i++){let s=`SELECT a${i},b, N'x  ${i}''z' FROM [T${i}] WHERE a${i}=${i} AND b BETWEEN ${i} AND ${i+1}`;let r=O.organize(s);assert.equal(O.fingerprint(s),O.fingerprint(r.sql));assert.equal(O.organize(r.sql).sql,r.sql);checks+=2;}
const cte=D.inspect("-- comentário\n;WITH c AS (SELECT id FROM dbo.base), d AS (SELECT id FROM c) SELECT * FROM d JOIN dbo.real r ON r.id=d.id WHERE r.txt='@P_FAKE'");assert.equal(cte.readOnly,true);assert.deepEqual(Array.from(cte.tables),['dbo.base','dbo.real']);assert.deepEqual(Array.from(cte.ctes),['c','d']);assert.equal(cte.params.length,0);checks+=4;
const {NexRapida:Q}=require('./carregar');const quoted=D.inspect('SELECT * FROM dbo.[Minha Tabela] a JOIN [Outra Tabela] b ON a.id=b.id');assert.deepEqual(Array.from(quoted.tables),['dbo.[Minha Tabela]','[Outra Tabela]']);assert.match(Q.samples(quoted)[0].sql,/FROM dbo\.\[Minha Tabela\]/);assert.equal(D.inspect('SELECT * FROM dbo.fn(1)').tables.length,0);assert.equal(D.isTableName('dbo.t; DROP TABLE x'),false);checks+=4;
console.log(JSON.stringify({named_cases:cases.length,generated_cases:1000,checks,sql_execution:false}));
