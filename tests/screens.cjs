// Vite and its API proxy must both point to the disposable test environment.
if(process.env.PCMS_DISPOSABLE_TEST!=='YES')throw new Error('Only run on an isolated, disposable test project.')
const {JSDOM}=require('jsdom')
const {Script}=require('node:vm')
const assert=require('node:assert/strict')
const base='http://127.0.0.1:15174'
const flows={
 manager:[['products','plans','tracking','checks','reports'],['checkForm','productForm','planForm','progressForm','trackingDetail','planDetail']],
 warehouse:[['receipts','issues','stock','checks'],['noteForm','stockHistory']],
 accountant:[['material','labor','overhead','calculation'],['materialPriceForm','calculationForm']]
}
async function main(){
 const html=await (await fetch(base)).text()
 const sources=[...html.matchAll(/<script src="(src\/[^"]+)"/g)].map(m=>m[1])
 assert.equal(sources.at(-1),'src/main.js')
 const scripts=await Promise.all(sources.map(async src=>{
   const res=await fetch(new URL(src,base))
   assert.equal(res.status,200,src)
   return new Script(await res.text(),{filename:src})
 }))
 for(const [ix,role] of ['manager','accountant','warehouse'].entries()){
  const dom=new JSDOM(html,{url:base,runScripts:'outside-only',pretendToBeVisual:true})
  const w=dom.window
  let cookie=''
  w.matchMedia=()=>({matches:false,addEventListener(){}})
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true}
  w.HTMLDialogElement.prototype.close=function(){this.open=false}
  w.HTMLElement.prototype.scrollIntoView=()=>{}
  w.fetch=async(path,opts)=>{
   const res=await fetch(base+path,{...opts,headers:{...opts.headers,Cookie:cookie}})
   if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
   return res
  }
  const q=s=>w.document.querySelector(s)
  try{
   for(const script of scripts)script.runInContext(dom.getInternalVMContext())
   w.pcms=w
   for(let i=0;i<100&&!q('#loginForm');i++)await new Promise(r=>setTimeout(r,20))
   w.pcms.prefill(ix)
   assert.equal(q('#f_username').value,role)
   q('#f_password').value=process.env['PCMS_'+role.toUpperCase()]
   await q('#loginForm').onsubmit({preventDefault(){},target:q('#loginForm')})
   assert(q('.shell'),role+' login failed')
   for(const page of flows[role][0]){
    w.pcms.go(page)
    assert(q('#content').textContent.length>20,page)
    const active=q('.sidebar nav .active')
    assert.equal(active.textContent,q('.crumb strong').textContent)
    assert.equal(active.childElementCount,0)
   }
   const params={progressForm:2,trackingDetail:1,planDetail:1,noteForm:'receipts',checkForm:'m1',stockHistory:'m1'}
   for(const modal of flows[role][1]){
    w.pcms[modal](params[modal])
    assert(q('#dialog').open,modal)
    q('#dialog').close()
   }
   if(role==='manager'){
    w.go('checks')
    w.checkForm('m2')
    assert(!q('#f_actual'))
    q('#f_code').value='KK-UI'
    await q('#modalForm').onsubmit({preventDefault(){},target:q('#modalForm')})
    assert(q('#content').textContent.includes('Chờ kiểm đếm'))
    w.checkForm('m3')
    q('#f_code').value='KK-REVIEW'
    await q('#modalForm').onsubmit({preventDefault(){},target:q('#modalForm')})
    assert(q('#content').textContent.includes('KK-REVIEW'))
   }
   if(role==='warehouse'){
    w.go('stock')
    for(const code of ['SPN-001','SPSX-001','SPN-002','SPSX-002'])assert(q('#content').textContent.includes(code),code)
    assert.equal(w.eval('stock("p4")'),70)
    assert.equal(w.eval('stock("p"+purchasedFor(4).id)'),0)
    w.noteForm('receipts')
    assert(!q('[name=lineItem]').textContent.includes('SPSX-'))
    assert(q('[name=lineItem]').textContent.includes('SPN-001'))
    q('[name=lineItem]').value=w.eval('"p"+purchasedFor(4).id')
    w.updateLines()
    assert(q('#f_plan').disabled)
    assert(!q('[name=linePrice]').disabled)
    q('#dialog').close()
    w.noteForm('issues')
    assert(q('[name=lineItem]').textContent.includes('SPN-001'))
    assert(q('[name=lineItem]').textContent.includes('SPSX-001'))
    q('#dialog').close()
    w.go('checks')
    assert(!q('#content').textContent.includes('Lập phiếu'))
    const id=w.eval('db.checks.find(n=>n.code==="KK-UI").id')
    w.countForm(id)
    assert.equal(q('#f_actual').value,'')
    q('#f_actual').value='500'
    q('#f_actual').oninput()
    assert.equal(q('#diff').textContent,'0')
    await q('#modalForm').onsubmit({preventDefault(){},target:q('#modalForm')})
    assert(q('#content').textContent.includes('Bình thường'))
    const reviewId=w.eval('db.checks.find(n=>n.code==="KK-REVIEW").id')
    w.countForm(reviewId)
    q('#f_actual').value='0'
    q('#f_actual').oninput()
    assert.equal(q('#diff').textContent,'-10')
    await q('#modalForm').onsubmit({preventDefault(){},target:q('#modalForm')})
    assert(q('#content').textContent.includes('Chờ quản lý'))
    await w.logout()
    w.prefill(0)
    q('#f_password').value=process.env.PCMS_MANAGER
    await q('#loginForm').onsubmit({preventDefault(){},target:q('#loginForm')})
    w.go('checks')
    w.reviewForm(reviewId)
    assert.equal(q('#f_decision').value,'')
    assert.equal(q('#f_decision').options.length,3)
    q('#f_decision').value='book'
    await q('#modalForm').onsubmit({preventDefault(){},target:q('#modalForm')})
    assert(q('#content').textContent.includes('Giữ số hệ thống'))
    assert.equal(w.eval('stock("m3")'),10)
   }
   if(role==='accountant'){
    w.go('material')
    assert(q('#content').textContent.includes('Bảng giá chung'))
    assert(q('#content').textContent.includes('310.000'))
    for(const price of [51000,50000]){
     w.materialPriceForm()
     assert(!q('#f_plan') && !q('#f_product'))
     q('#f_price_1').value=String(price)
     await q('#modalForm').onsubmit({preventDefault(){},target:q('#modalForm')})
     assert(!q('#dialog').open,q('#formError')?.textContent)
     assert(q('#content').textContent.includes(price===51000?'315.000':'310.000'))
    }
    for(const [type,key] of [['labor','department'],['overhead','basis']]){
     w.costForm(type)
     assert(q('#f_'+key),type)
     q('#dialog').close()
    }
   }
   if(role==='manager'){
    w.pcms.go('products')
    w.pcms.productForm()
    for(const [key,value] of Object.entries({code:'UI-1',name:'Sản phẩm UI',unit:'cái',spec:'20 cm'}))q('#f_'+key).value=value
    q('[name=lineQty]').value='3'
    await q('#modalForm').onsubmit({preventDefault(){},target:q('#modalForm')})
    assert(q('#content').textContent.includes('Sản phẩm UI'),q('#formError')?.textContent||'Product save')
   }
   await w.pcms.logout()
   assert(q('#loginForm'))
   console.log('HTML '+role+': pages and dialogs OK')
  }finally{w.close()}
 }
}
main().catch(e=>{console.error(e);process.exitCode=1})
