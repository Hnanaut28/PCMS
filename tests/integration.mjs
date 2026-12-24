import assert from 'node:assert/strict'
if(process.env.PCMS_DISPOSABLE_TEST!=='YES')throw new Error('Only run on an isolated, disposable test project.')
const root='http://127.0.0.1:15173'
function client(){
 let cookie='',data
 async function request(url,body,status=200){
   const res=await fetch(root+'/api/'+url,{headers:{'X-PCMS':'v8',Cookie:cookie,'Content-Type':'application/json'},method:body?'POST':'GET',body:body?JSON.stringify(body):undefined})
   if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
   const result=await res.json().catch(()=>null)
   assert.equal(res.status,status,url+' '+(result?.message??''))
   if(result?.data)data=result.data
   return result
 }
 return {request,get db(){return data},get cookie(){return cookie},sync:()=>request('state'),login:role=>request('login',{username:role,password:process.env['PCMS_'+role.toUpperCase()]}),
 async run(action,payload,status=200){return (await request('commands/'+action,{...payload,version:data.version},status))?.id}}
}
const m=client(),w=client(),a=client()
await m.request('state',null,401)
for(const [c,r] of [[m,'manager'],[w,'warehouse'],[a,'accountant']]){
 const login=await c.login(r)
 assert.equal(login.user.role,r)
 assert(!JSON.stringify(login).includes('password_hash'))
}
assert.equal(w.db.costs.length,0)
await w.run('product',{},403)
await a.run('calculate',{plan:1})
assert.equal(a.db.calculations[0].total,50000000)
assert.equal(a.db.calculations[0].unit,500000)
await m.run('product',{},409)
await m.sync()
const product={name:'Kệ',code:'SP-TEST',spec:'A',unit:'cái',bom:[{mid:1,qty:2}]}
let productId=await m.run('product',product)
await m.run('product',product,400)
await m.run('product',{...product,id:productId,name:'Kệ mới'})
const day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'}).format(new Date())
const period=day.slice(0,7)
const p=await m.run('plan',{product:productId,code:'KH-T',start:day,end:day,period,qty:5})
await m.run('progress',{id:p,actual:6,state:'Hoàn thành'},400)
await m.run('progress',{id:p,actual:5,state:'Hoàn thành'})
await m.run('deletePlan',{id:p},400)
await m.run('deleteProduct',{id:productId},400)
assert.equal(m.db.calculations.length,0)
console.log('Login, roles, conflict, product, BOM, plan and invalidation OK')
await w.sync()
const note={date:day,partner:'Kho',lines:[{item:'m1',qty:10,price:60000}]}
const receipt=await w.run('receipts',{...note,code:'PN-T'})
const check={item:'m1',book:130,actual:129,location:'A',reason:'Test'}
const stale=await w.run('checks',{...check,code:'KK-T'})
await w.run('confirm',{id:receipt})
await w.run('confirm',{id:receipt},400)
await w.run('confirm',{id:stale},400)
await w.run('cancel',{id:stale})
const count=await w.run('checks',{...check,book:140,actual:139,code:'KK-B'})
await w.run('confirm',{id:count})
const issue=await w.run('issues',{...note,code:'PX-T',plan:p})
await w.run('confirm',{id:issue})
await w.run('issues',{...note,code:'PX-X',plan:p,lines:[{item:'m1',qty:130}]},400)
const finished=await w.run('receipts',{...note,code:'PN-P',plan:p,lines:[{item:'p'+productId,qty:5,price:0}]})
await w.run('confirm',{id:finished})
console.log('Stock, duplicate, stale count, cancellation and issue OK')
await a.sync()
const line=a.db.issues.find(x=>x.id===issue).lines[0]
assert.equal(line.price,50714.285714)
const expense={date:day,period,plan:p,name:'Test',qty:10,price:line.price,type:'material',source:issue+':0',mid:1}
await a.run('cost',{...expense,code:'CP-M'})
await a.run('cost',{...expense,code:'CP-D'},400)
await a.run('cost',{code:'CP-L',type:'labor',date:day,period,plan:p,name:'Công',price:10000,qty:10,department:'Xưởng'})
await a.run('cost',{code:'CP-O',type:'overhead',date:day,period,name:'Điện',basis:'hours',price:21000})
await a.run('calculate',{plan:p})
assert.equal(a.db.calculations[0].overhead,1000)
assert.equal(a.db.allocations.filter(x=>x.pid===p).reduce((n,x)=>n+x.amount,0),1000)
await a.run('close',{period},400)
await m.sync()
await m.run('deletePlan',{id:2})
await a.sync()
for(const plan of [1,p])await a.run('calculate',{plan})
await a.run('close',{period})
await a.run('deleteCost',{id:1},400)
await a.request('logout',{})
await a.request('state',null,401)
const newPassword=crypto.randomUUID()
await m.request('password',{old:process.env.PCMS_MANAGER,new:newPassword})
await m.request('state',null,401)
await m.request('login',{username:'manager',password:process.env.PCMS_MANAGER},400)
await m.request('login',{username:'manager',password:newPassword})
console.log('Costs, source uniqueness, allocation, closing and logout OK')
