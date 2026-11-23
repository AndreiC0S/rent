import assert from "node:assert/strict";
import {test} from "node:test";
import {spawn} from "node:child_process";
import {randomBytes} from "node:crypto";
import {once} from "node:events";
import {createRequire} from "node:module";
import {createServer} from "node:net";
import {fileURLToPath} from "node:url";

const mysql=createRequire(new URL("../backend-auth/package.json",import.meta.url))("mysql2/promise");
async function reservePorts(){
  const servers=[];
  try{
    for(let i=0;i<4;i++){
      const server=createServer();
      server.listen(0,"127.0.0.1");
      await once(server,"listening");
      servers.push(server);
    }
    return servers.map(server=>String(server.address().port));
  }finally{await Promise.all(servers.map(server=>new Promise(resolve=>server.close(resolve))));}
}

test("Servicii independente, gateway și rezervări concurente",async t=>{
  const [PORT,IDENTITY_PORT,RENT_PORT,CLIENT_PORT]=await reservePorts();
  const database="rent_test_"+randomBytes(8).toString("hex");
  const dbEnv = {
    DB_HOST: process.env.DB_HOST || "127.0.0.1",
    DB_PORT: process.env.DB_PORT || "3306",
    DB_USERNAME: process.env.DB_USERNAME,
    DB_PASSWORD: process.env.DB_PASSWORD || "",
    DB_SOCKET: process.env.DB_SOCKET || "",
    DB_SSL: process.env.DB_SSL || "false",
  };
  assert.ok(dbEnv.DB_USERNAME, "Setează DB_USERNAME pentru instanța de test.");
  const connection = await mysql.createConnection({
    host: dbEnv.DB_HOST, port: Number(dbEnv.DB_PORT),
    user: dbEnv.DB_USERNAME, password: dbEnv.DB_PASSWORD,
    socketPath: dbEnv.DB_SOCKET || undefined,
    ssl: dbEnv.DB_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  });
  t.after(()=>connection.end());
  await connection.query("CREATE DATABASE ?? CHARACTER SET utf8mb4",[database]);
  const launcher=spawn(process.execPath,["scripts/services.mjs","start"],{
    cwd:fileURLToPath(new URL("../",import.meta.url)),stdio:["ignore","pipe","inherit"],
    env:{...process.env,...dbEnv,PORT,IDENTITY_PORT,RENT_PORT,CLIENT_PORT,DB_DATABASE:database,MASTER_INITIAL_PASSWORD:"master"}
  });
  const exit=once(launcher,"exit");
  try{
    await Promise.race([once(launcher.stdout,"data"),exit.then(()=>{throw Error("Pornire eșuată");})]);
    const base="http://127.0.0.1:"+PORT;
    async function call(path,body,cookie=""){
      return fetch(base+"/api"+path,{method:body?"POST":"GET",headers:{"content-type":"application/json",cookie},body:body?JSON.stringify(body):undefined});
    }
    assert.equal((await fetch(base+"/health")).status,200);
    assert.equal((await fetch("http://127.0.0.1:"+RENT_PORT+"/rent/cars")).status,403);
    const login=await call("/auth/login",{email:"master@master.ro",password:"master"});
    assert.equal(login.status,201);
    const cookie=login.headers.get("set-cookie").split(";")[0];
    assert.equal((await call("/rent/cars",{make:"Dacia",model:"Duster",plate:"B123TST",rate:160,state:"ready",docs:{}},cookie)).status,201);
    const [car]=await (await call("/rent/cars",undefined,cookie)).json();
    const date=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
    const added = await call("/rent/clients",{name:"Client de test",phone:"0700000000"},cookie);
    assert.equal(added.status,201);
    const client = await added.json();
    const companyResponse = await call("/client/clients",{kind:"company",company:"Firmă test",city:"Iași",county:"Iași",street:"Strada Test 2"},cookie);
    assert.equal(companyResponse.status,201);
    const company = await companyResponse.json();
    const filePath="/client/clients/"+company.id;
    assert.equal((await call(filePath+"/banks",{iban:"RO49AAAA1B31007593840000",currency:"RON",bank:"Test"},cookie)).status,201);
    const profile=await (await call(filePath,undefined,cookie)).json();
    assert.equal(profile.kind,"company");
    assert.equal(profile.street,"Strada Test 2");
    assert.equal(profile.banks.length,1);
    const data={vehicle:car.id,from:date(2),to:date(3),clientId:client.id};
    const results=await Promise.all([call("/rent/bookings",data,cookie),call("/rent/bookings",data,cookie)]);
    assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
    const [booking] = await (await call("/rent/bookings",undefined,cookie)).json();
    assert.equal(booking.clientId,client.id);
    assert.equal(booking.customer,"Client de test");
    assert.equal(booking.creatorEmail,"master@master.ro");
    assert.ok(Number.isFinite(Date.parse(booking.createdAt)));
    const history=await (await call("/client/clients/"+client.id+"/history",undefined,cookie)).json();
    assert.deepEqual(history.map(item=>item.id),[booking.id]);
    const available=await call("/rent/available?from="+data.from+"&to="+data.to,undefined,cookie);
    assert.deepEqual(await available.json(),[]);
  }finally{
    launcher.kill();await exit;
    await connection.query("DROP DATABASE ??",[database]);
  }
});
