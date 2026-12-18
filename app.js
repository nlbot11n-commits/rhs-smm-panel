const getUser=()=>JSON.parse(localStorage.getItem("rhs_user")||"null");
const api=(p,o={})=>{o.headers={...(o.headers||{}),"x-user-id":getUser()?.id||""};return fetch(p,o)};
function logout(){localStorage.removeItem("rhs_user");location.href="/login.html"}
async function loadMe(){
 const r=await api("/api/me"); if(!r.ok){location.href="/login.html";return null}
 const d=await r.json(); localStorage.setItem("rhs_user",JSON.stringify(d.user));
 ["name","email","balance"].forEach(k=>{const e=document.getElementById(k);if(e)e.textContent=k==="balance"?`৳${Number(d.user[k]).toFixed(2)}`:d.user[k]});
 return d.user;
}
async function loadServices(){
 const r=await fetch("/api/services"); const d=await r.json(); const s=document.getElementById("service");
 if(!s)return; d.services.forEach(x=>{const o=document.createElement("option");o.value=x.id;o.textContent=`${x.category} — ${x.name} — ৳${x.price_per_1000}/1000`;o.dataset.price=x.price_per_1000;o.dataset.min=x.min_qty;o.dataset.max=x.max_qty;s.appendChild(o)});
 s.onchange=updateCharge; document.getElementById("quantity").oninput=updateCharge;
}
function updateCharge(){const s=document.getElementById("service"),q=Number(document.getElementById("quantity").value||0),p=Number(s.selectedOptions[0]?.dataset.price||0);document.getElementById("charge").textContent=`Charge: ৳${(q*p/1000).toFixed(2)}`}
if(location.pathname==="/dashboard.html"||location.pathname==="/profile.html") loadMe();
if(location.pathname==="/services.html"){loadMe();loadServices();document.getElementById("orderForm").onsubmit=async e=>{e.preventDefault();const r=await api("/api/orders",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({service_id:document.getElementById("service").value,link:document.getElementById("link").value,quantity:Number(document.getElementById("quantity").value)})});const d=await r.json();document.getElementById("msg").textContent=r.ok?`Order created: ${d.order_id}`:(d.error||"Failed")}};
if(location.pathname==="/orders.html"){loadMe();(async()=>{const r=await api("/api/orders");const d=await r.json();document.getElementById("orders").innerHTML=(d.orders||[]).map(o=>`<div class="card row"><span><b>${o.service_name}</b><br><small>${o.link}</small></span><span>৳${o.charge}<br><span class="pill">${o.status}</span></span></div>`).join("")||"<div class='card'>No orders yet.</div>"})()}
if(location.pathname==="/funds.html"){loadMe();document.getElementById("fundForm").onsubmit=async e=>{e.preventDefault();const r=await api("/api/deposits",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({method:document.getElementById("method").value,amount:Number(document.getElementById("amount").value),transaction_id:document.getElementById("txid").value})});const d=await r.json();document.getElementById("msg").textContent=r.ok?"Deposit submitted for admin review.":(d.error||"Failed")}}
if(location.pathname==="/support.html"){document.getElementById("ticketForm").onsubmit=async e=>{e.preventDefault();const r=await api("/api/tickets",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({subject:document.getElementById("subject").value,message:document.getElementById("message").value})});const d=await r.json();document.getElementById("msg").textContent=r.ok?"Ticket submitted.":(d.error||"Failed")}}