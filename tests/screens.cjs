// Integration check of the actual HTML served by Spring, using jsdom 26.
if(process.env.PCMS_DISPOSABLE_TEST!=='YES')throw new Error('Only run on an isolated, disposable test project.')
const {JSDOM}=require('jsdom')
const assert=require('node:assert/strict')
const base='http://127.0.0.1:15173'
const flows={
 manager:[['products','plans','tracking','reports'],['productForm','planForm','progressForm','trackingDetail','planDetail']],
 warehouse:[['receipts','issues','stock','checks'],['noteForm','checkForm','stockHistory']],
 accountant:[['material','labor','overhead','calculation'],['costForm','calculationForm']]
}
async function main(){
 const html=await (await fetch(base)).text()
 const script=await (await fetch(base+'/app.js')).text()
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
   w.eval(script+';window.pcms={prefill,go,productForm,planForm,progressForm,planDetail,trackingDetail,noteForm,checkForm,stockHistory,costForm,calculationForm,logout};')
   for(let i=0;i<100&&!q('#loginForm');i++)await new Promise(r=>setTimeout(r,20))
   w.pcms.prefill(ix)
   assert.equal(q('#f_username').value,role)
   q('#f_password').value=process.env['PCMS_'+role.toUpperCase()]
   await q('#loginForm').onsubmit({preventDefault(){},target:q('#loginForm')})
   assert(q('.shell'),role+' login failed')
   for(const page of flows[role][0]){
    w.pcms.go(page)
    assert(q('#content').textContent.length>20,page)
    assert(q('.sidebar nav .active'))
   }
   const params={progressForm:2,trackingDetail:1,planDetail:1,noteForm:'receipts',checkForm:'m1',stockHistory:'m1',costForm:'material'}
   for(const modal of flows[role][1]){
    w.pcms[modal](params[modal])
    assert(q('#dialog').open,modal)
    q('#dialog').close()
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
   console.log('HTML '+role+': four pages and dialogs OK')
  }finally{w.close()}
 }
}
main().catch(e=>{console.error(e);process.exitCode=1})
