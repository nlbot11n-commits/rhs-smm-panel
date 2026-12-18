const $=id=>document.getElementById(id);
const saveUser=u=>localStorage.setItem("rhs_user",JSON.stringify(u));
if($("loginForm")) $("loginForm").addEventListener("submit",async e=>{
 e.preventDefault(); $("msg").textContent="Logging in...";
 const r=await fetch("/api/auth/login",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({email:$("email").value,password:$("password").value})});
 const d=await r.json(); if(!r.ok){$("msg").textContent=d.error||"Login failed";return}
 saveUser(d.user); location.href="/dashboard.html";
});
if($("registerForm")) $("registerForm").addEventListener("submit",async e=>{
 e.preventDefault(); $("msg").textContent="Creating account...";
 const r=await fetch("/api/auth/register",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({name:$("name").value,email:$("email").value,password:$("password").value})});
 const d=await r.json(); if(!r.ok){$("msg").textContent=d.error||"Registration failed";return}
 saveUser(d.user); location.href="/dashboard.html";
});