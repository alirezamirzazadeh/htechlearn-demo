/* HTech Learn — Supabase authentication gate
 * Public client configuration only. Never place service_role keys in this file.
 */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://pgajxfhnlszhqbejpokt.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_LzzzmX9RniOxYUi3KXC9jQ_1411Dx99';
  const SITE_URL = 'https://alirezamirzazadeh.github.io/htechlearn-demo/';
  const root = document.getElementById('app');

  const style = document.createElement('style');
  style.textContent = `
    .auth-shell{min-height:100vh;display:grid;grid-template-columns:minmax(280px,42%) 1fr;background:#f3f6fb;color:#17283f;font-family:Vazirmatn,Tahoma,Arial,sans-serif}
    .auth-aside{padding:56px clamp(24px,5vw,76px);background:linear-gradient(145deg,#10243e,#1c3b61);color:#fff;display:flex;flex-direction:column;justify-content:space-between;border-left:4px solid #c9a45c}
    .auth-brand{font-size:24px;font-weight:800;letter-spacing:.2px}.auth-brand small{display:block;font-size:11px;font-weight:400;opacity:.7;margin-top:7px;letter-spacing:1px}
    .auth-aside h1{font-size:clamp(28px,3vw,42px);line-height:1.7;margin:38px 0 12px}.auth-aside p{line-height:2;color:#d6e2f2;max-width:440px}
    .auth-aside .auth-foot{font-size:12px;color:#c0cfe2}
    .auth-main{display:grid;place-items:center;padding:32px 20px}.auth-card{width:min(100%,510px);background:#fff;border:1px solid #e2e8f0;border-radius:22px;padding:clamp(24px,4vw,42px);box-shadow:0 20px 60px #142b4812}
    .auth-eyebrow{font-size:12px;color:#55708e;font-weight:700}.auth-card h2{font-size:25px;margin:10px 0}.auth-muted{color:#718096;line-height:1.9;font-size:13px}
    .auth-tabs{display:flex;gap:8px;background:#f1f5f9;padding:5px;border-radius:12px;margin:24px 0}
    .auth-tabs button,.auth-btn{border:0;border-radius:10px;padding:12px 16px;font:inherit;cursor:pointer}
    .auth-tabs button{flex:1;background:transparent;color:#53657a}.auth-tabs button.active{background:#fff;color:#17365a;box-shadow:0 2px 8px #12243e12;font-weight:700}
    .auth-form label{display:block;font-size:12px;font-weight:700;margin:14px 0 7px}
    .auth-form input{width:100%;box-sizing:border-box;border:1px solid #d6dfeb;border-radius:10px;padding:13px 14px;font:inherit;font-size:14px;outline:none;background:#fff;color:#17283f}
    .auth-form input:focus{border-color:#4775b8;box-shadow:0 0 0 3px #4775b81a}
    .auth-btn{width:100%;background:#173b65;color:#fff;font-weight:700;margin-top:20px;border:1px solid #c9a45c}.auth-btn:disabled{opacity:.55;cursor:wait}
    .auth-msg{padding:12px 14px;border-radius:10px;background:#eff6ff;color:#254c78;font-size:13px;line-height:1.9;margin:14px 0}
    .auth-error{background:#fff1f0;color:#9c2f29}.auth-success{background:#edf8f1;color:#21633b}
    .auth-note{font-size:11px;color:#718096;line-height:1.9;margin-top:18px;border-top:1px solid #edf0f5;padding-top:13px}
    .auth-brand{color:#f0d69b;font-size:27px;letter-spacing:.4px}.auth-brand small{color:#9cc6c6}
    .auth-aside h1{font-weight:800;letter-spacing:-.5px}.auth-aside p{font-size:14px}
    .auth-main{background:radial-gradient(circle at 20% 20%,#fff 0,#f5f7fb 55%,#edf2f8 100%)}
    .auth-card{border-top:4px solid #c9a45c}
    .auth-tabs button.active{border-bottom:2px solid #259e99}
    .auth-form input:focus{border-color:#259e99;box-shadow:0 0 0 3px #259e991a}
    .auth-btn{background:linear-gradient(135deg,#173b65,#1b5665);box-shadow:0 8px 18px #173b6520}
    .auth-logout{background:#173b65;border:1px solid #c9a45c}
    .auth-admin{width:min(100%,900px)}.auth-table{width:100%;border-collapse:collapse;margin-top:20px;font-size:13px}.auth-table th,.auth-table td{padding:12px;border-bottom:1px solid #e8edf3;text-align:right}
    .auth-actions{display:flex;gap:8px;flex-wrap:wrap}.auth-actions button{border:0;border-radius:8px;padding:8px 12px;cursor:pointer;font:inherit}.auth-approve{background:#e8f6ed;color:#20643b}.auth-reject{background:#fff0ef;color:#9b302a}
    .auth-logout{position:fixed;z-index:9999;left:18px;bottom:18px;border:0;border-radius:12px;background:#173b65;color:white;padding:11px 16px;font:inherit;cursor:pointer;box-shadow:0 6px 22px #142b4830}
    @media(max-width:760px){.auth-shell{grid-template-columns:1fr}.auth-aside{padding:24px;min-height:190px}.auth-aside h1{font-size:25px;margin:20px 0 0}.auth-aside p,.auth-aside .auth-foot{display:none}.auth-main{padding:20px 14px}.auth-card{padding:24px 18px}}

    /* A. Mirzazadeh brand refresh */
    .auth-shell{background:#f7f6f2;color:#1f2937;font-family:Vazirmatn,Tahoma,Arial,sans-serif!important}
    .auth-aside{background:linear-gradient(145deg,#14243a 0%,#203953 100%);border-left:4px solid #c9a44c}
    .auth-brand{display:flex;flex-direction:column;align-items:flex-start;gap:12px;color:#f1d99f;font-size:12px;letter-spacing:0}
    .auth-brand-logo-frame{width:min(100%,340px);background:transparent;border:0;border-radius:0;padding:0;box-shadow:none}
    .auth-brand-logo{display:block;width:100%;height:auto;object-fit:contain}
    .auth-brand small{font-size:11px;color:#e6d4a8;opacity:1;letter-spacing:0;line-height:1.9;margin-top:0}
    .auth-aside h1{color:#fff;font-weight:800}
    .auth-aside p{color:#e2e9f2}
    .auth-main{background:radial-gradient(circle at 18% 15%,#fff 0,#f7f6f2 55%,#eeeae0 100%)}
    .auth-card{border:1px solid #e8e2d6;border-top:4px solid #c9a44c;box-shadow:0 20px 60px rgba(20,36,58,.09)}
    .auth-card h2{color:#14243a}
    .auth-eyebrow{color:#9b762f}
    .auth-tabs{background:#f2efe7}
    .auth-tabs button.active{color:#14243a;border-bottom:2px solid #c9a44c}
    .auth-form input{font-family:Vazirmatn,Tahoma,Arial,sans-serif}
    .auth-form input:focus{border-color:#c9a44c;box-shadow:0 0 0 3px rgba(201,164,76,.16)}
    .auth-btn,.auth-logout{background:linear-gradient(135deg,#14243a,#263f5a);border:1px solid #c9a44c;color:#fff}
    .auth-btn:hover,.auth-logout:hover{background:linear-gradient(135deg,#203953,#304c69)}
    .auth-methods,.auth-identifier-tabs{display:flex;gap:6px;padding:5px;background:#f2efe7;border-radius:11px;margin:10px 0 16px}.auth-methods button,.auth-identifier-tabs button{flex:1;min-width:0;border:1px solid transparent;border-radius:8px;padding:10px 5px;font:inherit;font-size:12px;color:#5a6876;background:transparent;cursor:pointer}.auth-methods button.active,.auth-identifier-tabs button.active{background:#fff;color:#14243a;border-color:#d7c28d;font-weight:700;box-shadow:0 2px 6px #14243a10}.auth-resend{background:transparent;border:0;color:#173b65;font:inherit;font-size:12px;cursor:pointer;padding:8px}.auth-resend:disabled{opacity:.5;cursor:default}.auth-methods button:focus-visible,.auth-identifier-tabs button:focus-visible{outline:2px solid #c9a44c;outline-offset:2px}
    .auth-approve{background:#edf5ef;color:#28613f}
    .auth-reject{background:#fbefed;color:#963f37}
    @media(max-width:760px){.auth-aside{min-height:180px;padding:20px 18px}.auth-brand-logo-frame{width:min(100%,245px)}.auth-aside h1{font-size:23px;margin:14px 0 0}.auth-aside>div:nth-child(2) p{display:none}}
  `;
  document.head.appendChild(style);

  let client = null;
  let currentProfile = null;
  let mode = 'login';
  let passwordSetup = false;
  let loginMethod='email', identifierKind='phone', loginReady={enabled:false,sms:false};
  let otpStage=false, otpIdentifier='', otpReadyAt=0, otpExpiresAt=0, otpTimer=null;
  function resetOtp(){otpStage=false;otpIdentifier='';otpReadyAt=0;otpExpiresAt=0;}
  async function identifierCall(body){
    const response=await fetch(SUPABASE_URL+'/functions/v1/htech-identifier-login',{method:'POST',headers:{apikey:SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});
    const result=await response.json();
    if(!response.ok){const errors={not_ready:'این روش ورود هنوز فعال نشده است. از ورود با ایمیل استفاده کنید.',rate_limit:'تعداد تلاش‌ها بیش از حد مجاز است؛ کمی بعد دوباره تلاش کنید.',invalid_credentials:'اطلاعات ورود صحیح نیست یا شماره همراه حساب هنوز تأیید نشده است.',invalid:'اطلاعات واردشده معتبر نیست.'};throw new Error(errors[result.error]||'ارتباط با سرویس ورود برقرار نشد.');}
    return result;
  }
  async function checkLoginReady(){
    try{loginReady=await identifierCall({action:'status'});}catch{loginReady={enabled:false,sms:false};}
    updateLoginAvailability();
  }
  function updateLoginAvailability(){
    const submit=document.getElementById('auth-submit'), notice=document.getElementById('identifier-notice');
    if(!notice||!submit||mode!=='login'||loginMethod==='email')return;
    const ready=loginReady.enabled&&(loginMethod!=='otp'||loginReady.sms);
    notice.textContent=ready?'ابتدا شماره همراه ثبت‌شده خود را در پروفایل تأیید کنید.':'این روش هنوز فعال نیست. برای ورود با رمز عبور، گزینه ایمیل (موقت) را انتخاب کنید.';
    if(!ready)submit.disabled=true;
    else if(!otpStage)submit.disabled=false;
  }
  function otpClock(){
    const node=document.getElementById('otp-clock'),resend=document.getElementById('otp-resend'),submit=document.getElementById('auth-submit');
    if(!node||!resend){clearInterval(otpTimer);otpTimer=null;return;}
    const remaining=Math.max(0,Math.ceil((otpExpiresAt-Date.now())/1000)), wait=Math.max(0,Math.ceil((otpReadyAt-Date.now())/1000));
    node.textContent=remaining?'اعتبار کد: '+Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0'):'مهلت کد پایان یافت؛ کد جدید دریافت کنید.';
    resend.disabled=wait>0||!loginReady.enabled||!loginReady.sms||resend.dataset.busy==='1';
    resend.textContent=wait?'ارسال مجدد پس از '+wait+' ثانیه':'ارسال مجدد کد';
    if(submit&&remaining===0)submit.disabled=true;
  }
  function beginOtp(identifier){otpIdentifier=identifier;otpStage=true;otpReadyAt=Date.now()+60000;otpExpiresAt=Date.now()+120000;authForm();document.getElementById('auth-feedback').innerHTML=message('اگر حساب واجد شرایط باشد، کد ورود به شماره همراه تأییدشده ارسال می‌شود.','auth-success');}

  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[c]));
  const message = (text, type='') => `<div class="auth-msg ${type}">${esc(text)}</div>`;
  const normalizeDigits = value => String(value ?? '')
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const normalizeStudentCode = value => normalizeDigits(value).trim();
  const validNationalCode = value => {
    const s=normalizeDigits(value).trim();
    if(!/^\d{10}$/.test(s)||/^(\d)\1{9}$/.test(s))return false;
    const r=[...s.slice(0,9)].reduce((sum,d,i)=>sum+Number(d)*(10-i),0)%11;
    return Number(s[9])===(r<2?r:11-r);
  };
  const normalizeIranPhone = value => {
    let phone = normalizeDigits(value).replace(/[^\d+]/g, '');
    if (phone.startsWith('+98')) phone = '0' + phone.slice(3);
    else if (phone.startsWith('0098')) phone = '0' + phone.slice(4);
    else if (phone.startsWith('98') && phone.length === 12) phone = '0' + phone.slice(2);
    else if (/^9\d{9}$/.test(phone)) phone = '0' + phone;
    return /^09\d{9}$/.test(phone) ? phone : '';
  };
  const friendlyAuthError = error => {
    const raw = String(error?.message || error || '');
    const lower = raw.toLowerCase();
    if (lower.includes('user already registered') || lower.includes('already been registered') || lower.includes('user_already_exists')) {
      return 'این ایمیل قبلاً ثبت‌نام شده است. از بخش ورود یا بازیابی رمز عبور استفاده کنید.';
    }
    if(raw.includes('INVALID_NATIONAL_CODE'))return 'کد ملی معتبر وارد کنید.';
    if(raw.includes('NATIONAL_CODE_UNAVAILABLE'))return 'ثبت کد ملی امکان‌پذیر نیست. با مدیر سامانه تماس بگیرید.';
    if (raw.includes('STUDENT_CODE_ALREADY_EXISTS') || error?.code === '23505' || lower.includes('database error saving new user')) {
      return 'ثبت‌نام در پایگاه داده تکمیل نشد. ممکن است کد دانشجویی یا کد ملی نامعتبر یا تکراری باشد. اطلاعات را بررسی و صفحه را به‌روزرسانی کنید؛ اگر مشکل ادامه داشت، با مدیر سامانه تماس بگیرید و با ایمیل دیگری ثبت‌نام نکنید.';
    }
    if (lower.includes('signup is disabled') || lower.includes('signups not allowed') || lower.includes('signups are disabled')) {
      return 'ثبت‌نام عمومی در سرویس احراز هویت غیرفعال است. مدیر باید امکان ثبت‌نام کاربران جدید را در تنظیمات Auth فعال کند.';
    }
    if (lower.includes('invalid email') || lower.includes('unable to validate email')) {
      return 'فرمت آدرس ایمیل معتبر نیست. ایمیل را بررسی کنید.';
    }
    if (lower.includes('weak password') || lower.includes('password is too weak')) {
      return 'رمز عبور انتخاب‌شده با سیاست امنیتی سامانه سازگار نیست. رمز قوی‌تری انتخاب کنید.';
    }
    if (lower.includes('email not confirmed')) {
      return 'ایمیل حساب هنوز تأیید نشده است. لینک ارسال‌شده به ایمیل را باز کنید یا درخواست ارسال مجدد بدهید.';
    }
    if (lower.includes('invalid login credentials')) {
      return 'ایمیل یا رمز عبور صحیح نیست. اطلاعات را بررسی کنید یا رمز عبور را بازیابی کنید.';
    }
    if (lower.includes('email rate limit exceeded') || lower.includes('rate limit')) {
      return 'تعداد درخواست‌های ارسال ایمیل از حد مجاز بیشتر شده است. کمی بعد دوباره تلاش کنید.';
    }
    if (lower.includes('failed to fetch') || lower.includes('network') || lower.includes('fetch')) {
      return 'ارتباط با سرور برقرار نشد. اینترنت را بررسی کنید و دوباره تلاش کنید.';
    }
    if (lower.includes('password should be at least') || lower.includes('password is too short')) {
      return 'رمز عبور باید حداقل ۸ کاراکتر داشته باشد.';
    }
    return raw || 'عملیات انجام نشد. چند لحظه بعد دوباره تلاش کنید.';
  };

  function frame(content) {
    if(otpTimer!==null){clearInterval(otpTimer);otpTimer=null;}
    root.innerHTML = `
      <div class="auth-shell" dir="rtl">
        <aside class="auth-aside">
          <div class="auth-brand"><div class="auth-brand-logo-frame"><img class="auth-brand-logo" src="https://alirezamirzazadeh.ir/wp-content/uploads/2026/08/ChatGPT-Image-Aug-28-2026-02_13_56-AM.png" alt="A. Mirzazadeh Accountant"></div><small>سامانه آموزشی دکتر علیرضا میرزازاده</small></div>
          <div><h1>آموزش، منظم‌تر<br>یادگیری، ماندگارتر</h1>
            <p>محیط یکپارچه مدیریت کلاس‌ها، منابع آموزشی و ارتباط استاد و دانشجو.</p></div>
          <div class="auth-foot">طراحی و توسعه: H Tech</div>
        </aside>
        <main class="auth-main">${content}</main>
      </div>`;
  }

  function authForm() {
    const signup = mode === 'signup';
    const alternate=!signup&&loginMethod!=='email', otp=alternate&&loginMethod==='otp';
    frame(`
      <section class="auth-card">
        <span class="auth-eyebrow">سامانه آموزشی دکتر علیرضا میرزازاده</span>
        <h2>${signup ? 'ایجاد حساب دانشجویی' : 'ورود به حساب کاربری'}</h2>
        <p class="auth-muted">${signup ? 'اطلاعات خود را وارد کنید. پس از تأیید ایمیل و تأیید عضویت توسط مدیر سامانه، امکان ورود خواهید داشت.' : 'روش ورود به حساب خود را انتخاب کنید.'}</p>
        <div class="auth-tabs">
          <button type="button" class="${!signup?'active':''}" id="tab-login">ورود</button>
          <button type="button" class="${signup?'active':''}" id="tab-signup">ثبت‌نام دانشجو</button>
        </div>
        ${!signup?`<div class="auth-methods" role="group" aria-label="روش ورود"><button type="button" data-login-method="password" aria-pressed="${loginMethod!=='otp'}" class="${loginMethod!=='otp'?'active':''}">رمز عبور</button><button type="button" data-login-method="otp" aria-pressed="${loginMethod==='otp'}" class="${loginMethod==='otp'?'active':''}">رمز یک‌بارمصرف</button></div>`:''}
        <div id="auth-feedback" role="status"></div>
        <form class="auth-form" id="auth-form">
          ${signup ? `
            <label for="full_name">نام و نام خانوادگی</label><input id="full_name" name="full_name" required maxlength="120" autocomplete="name">
            <label for="student_code">کد دانشجویی</label><input id="student_code" name="student_code" required maxlength="40" autocomplete="off">
            <label for="national_code">کد ملی <span aria-hidden="true">*</span></label><input id="national_code" name="national_code" type="text" inputmode="numeric" dir="ltr" required minlength="10" maxlength="10" pattern="[0-9]{10}" autocomplete="off" placeholder="کد ملی ۱۰ رقمی"><p class="auth-muted" style="font-size:11px">برای ورود آتی با کد ملی؛ شماره در فهرست دانشجویان نمایش داده نمی‌شود.</p>
            <label for="phone">شماره همراه</label><input id="phone" name="phone" type="tel" required maxlength="20" inputmode="tel" autocomplete="tel" placeholder="09xxxxxxxxx یا +989xxxxxxxxx">
          ` : ''}
          ${!signup?`<div class="auth-identifier-tabs" role="group" aria-label="شناسه ورود"><button type="button" data-identifier-kind="phone" aria-pressed="${alternate&&identifierKind==='phone'}" class="${alternate&&identifierKind==='phone'?'active':''}">شماره همراه</button><button type="button" data-identifier-kind="national" aria-pressed="${alternate&&identifierKind==='national'}" class="${alternate&&identifierKind==='national'?'active':''}">کد ملی</button>${!otp?`<button type="button" data-identifier-kind="email" aria-pressed="${!alternate}" class="${!alternate?'active':''}">ایمیل (موقت)</button>`:''}</div>`:''}
          ${alternate?`
            ${otpStage&&otp?`<label for="otp-token">کد تأیید ۶ رقمی</label><input id="otp-token" name="token" type="text" dir="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" required><p class="auth-muted" id="otp-clock" role="timer"></p><button type="button" class="auth-resend" id="otp-resend">ارسال مجدد کد</button><button type="button" class="auth-resend" id="otp-back">تغییر شناسه</button>`:`<label for="login-identifier">${identifierKind==='phone'?'شماره همراه':'کد ملی'}</label><input id="login-identifier" name="identifier" type="text" dir="ltr" inputmode="${identifierKind==='phone'?'tel':'numeric'}" autocomplete="${identifierKind==='phone'?'tel':'off'}" maxlength="${identifierKind==='phone'?20:10}" placeholder="${identifierKind==='phone'?'09xxxxxxxxx':'کد ملی ۱۰ رقمی'}" required>`}
            <p class="auth-muted" id="identifier-notice"></p>`:`<label for="email">ایمیل</label><input id="email" name="email" type="email" required autocomplete="email">${!signup?'<p class="auth-muted">تا زمان راه‌اندازی ورود پیامکی، با ایمیل و رمز عبور فعلی وارد شوید.</p>':''}`}
          ${otp?'':`<label for="password">رمز عبور</label><input id="password" name="password" type="password" required ${signup?'minlength="8"':''} autocomplete="${signup?'new-password':'current-password'}">`}
          <button class="auth-btn" id="auth-submit" type="submit">${signup?'ثبت‌نام و ارسال ایمیل تأیید':otp?(otpStage?'تأیید و ورود':'دریافت رمز یک‌بارمصرف'):'ورود'}</button>
        </form>
        ${!signup ? '<button type="button" id="forgot-password" class="register-link">فراموشی یا تعیین رمز عبور</button>' : ''}
        <p class="auth-note">اطلاعات حساب در سرویس احراز هویت Supabase نگهداری می‌شود. رمز عبور هرگز در کد سایت ذخیره نمی‌شود.</p>
      </section>`);
    document.getElementById('tab-login').onclick = () => { mode='login'; loginMethod='email'; resetOtp(); authForm(); };
    document.getElementById('tab-signup').onclick = () => { mode='signup'; authForm(); };
    document.getElementById('auth-form').onsubmit = submitAuth;
    const nationalInput=document.getElementById('national_code');
    if(nationalInput)nationalInput.addEventListener('input',()=>{nationalInput.value=normalizeDigits(nationalInput.value).replace(/[^0-9]/g,'').slice(0,10);});
    const codeInput = document.getElementById('student_code');
    if (codeInput) codeInput.addEventListener('input', () => {
      codeInput.value = normalizeDigits(codeInput.value);
    });
    const phoneInput = document.getElementById('phone');
    if (phoneInput) {
      phoneInput.addEventListener('input', () => {
        phoneInput.value = normalizeDigits(phoneInput.value).replace(/[^0-9+]/g, '');
      });
      phoneInput.addEventListener('blur', () => {
        const normalized = normalizeIranPhone(phoneInput.value);
        if (normalized) phoneInput.value = normalized;
      });
    }
    const forgot = document.getElementById('forgot-password');
    if (forgot) forgot.onclick = () => recoveryRequest(document.getElementById('email')?.value||'');
    root.querySelectorAll('[data-login-method]').forEach(b=>b.onclick=()=>{loginMethod=b.dataset.loginMethod==='password'?(loginReady.enabled?'password':'email'):'otp';resetOtp();authForm();});
    root.querySelectorAll('[data-identifier-kind]').forEach(b=>b.onclick=()=>{if(b.dataset.identifierKind==='email'){loginMethod='email';}else{identifierKind=b.dataset.identifierKind;if(loginMethod==='email')loginMethod='password';}resetOtp();authForm();});
    const input=document.getElementById('login-identifier')||document.getElementById('otp-token');
    if(input)input.oninput=()=>{input.value=normalizeDigits(input.value).replace(identifierKind==='phone'&&input.id==='login-identifier'?/[^0-9+]/g:/[^0-9]/g,'');};
    const back=document.getElementById('otp-back');if(back)back.onclick=()=>{resetOtp();authForm();};
    const resend=document.getElementById('otp-resend');if(resend)resend.onclick=async()=>{
      if(Date.now()<otpReadyAt||resend.dataset.busy==='1')return;
      resend.dataset.busy='1';resend.disabled=true;
      try{await identifierCall({action:'send',kind:identifierKind,identifier:otpIdentifier});if(resend.isConnected)beginOtp(otpIdentifier);}
      catch(e){if(resend.isConnected)document.getElementById('auth-feedback').innerHTML=message(e.message,'auth-error');}
      finally{resend.dataset.busy='0';}
    };
    updateLoginAvailability();
    if(otpStage&&otp){otpClock();otpTimer=setInterval(otpClock,1000);}
  }

  async function resendSignupConfirmation(email) {
    const feedback = document.getElementById('auth-feedback');
    const button = document.getElementById('resend-confirmation');
    if (!email || !feedback) return;
    if (button) {
      button.disabled = true;
      button.textContent = 'در حال ارسال…';
    }
    try {
      const { error } = await client.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: SITE_URL }
      });
      if (error) throw error;
      feedback.innerHTML = message('درخواست ارسال مجدد ثبت شد. صندوق ورودی و پوشه هرزنامه را بررسی کنید.','auth-success') +
        '<button type="button" class="register-link" id="resend-confirmation">ارسال مجدد لینک تأیید</button>';
      document.getElementById('resend-confirmation').onclick = () => resendSignupConfirmation(email);
    } catch (error) {
      feedback.innerHTML = message(friendlyAuthError(error),'auth-error') +
        '<button type="button" class="register-link" id="resend-confirmation">تلاش مجدد برای ارسال ایمیل</button>';
      document.getElementById('resend-confirmation').onclick = () => resendSignupConfirmation(email);
    } finally {
      const current = document.getElementById('resend-confirmation');
      if (current) current.disabled = false;
    }
  }

  async function submitAuth(event) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const email = String(form.get('email') || '').trim().toLowerCase();
    const password = String(form.get('password') || '');
    const feedback = document.getElementById('auth-feedback');
    const button = document.getElementById('auth-submit');
    if (!button || !feedback) return;
    button.disabled = true;
    button.textContent = 'لطفاً صبر کنید…';
    feedback.innerHTML = '';
    try {
      if (mode === 'signup') {
        const fullName = String(form.get('full_name') || '').trim();
        const studentCode = normalizeStudentCode(form.get('student_code'));
        const nationalCode=normalizeDigits(form.get('national_code')).trim();
        if(!validNationalCode(nationalCode))throw new Error('کد ملی ۱۰ رقمی معتبر وارد کنید.');
        const phone = normalizeIranPhone(form.get('phone'));
        if (fullName.length < 3) throw new Error('نام و نام خانوادگی را کامل وارد کنید.');
        if (!studentCode) throw new Error('کد دانشجویی را وارد کنید.');
        if (!phone) throw new Error('شماره همراه معتبر نیست. شماره را به شکل 09123456789 یا +989123456789 وارد کنید.');
        if (!email) throw new Error('ایمیل معتبر وارد کنید.');
        if (password.length < 8) throw new Error('رمز عبور باید حداقل ۸ کاراکتر داشته باشد.');
        const { data, error } = await client.auth.signUp({
          email, password,
          options: {
            emailRedirectTo: SITE_URL,
            data: { full_name: fullName, student_code: studentCode, phone, national_code:nationalCode }
          }
        });
        if (error) throw error;
        if (data.user?.identities && data.user.identities.length === 0) {
          feedback.innerHTML = message('این ایمیل قبلاً ثبت‌نام شده است. از بخش ورود یا بازیابی رمز عبور استفاده کنید.','auth-error');
          return;
        }
        if (data.session) {
          await loadProfile(data.user);
        } else {
          feedback.innerHTML = message('درخواست ثبت‌نام پذیرفته شد. لینک تأیید به ایمیل شما ارسال شده است. پس از بازکردن لینک، از همین صفحه وارد شوید. حساب پس از تأیید مدیر سامانه فعال می‌شود.','auth-success') +
            '<button type="button" class="register-link" id="resend-confirmation">ارسال مجدد لینک تأیید</button>';
          document.getElementById('resend-confirmation').onclick = () => resendSignupConfirmation(email);
          formElement.reset();
        }
      } else if(loginMethod!=='email') {
        if(!loginReady.enabled||(loginMethod==='otp'&&!loginReady.sms))throw new Error('این روش هنوز فعال نیست.');
        const identifier=otpStage&&loginMethod==='otp'?otpIdentifier:(identifierKind==='phone'?normalizeIranPhone(form.get('identifier')):normalizeDigits(form.get('identifier')).trim());
        if(!identifier||(identifierKind==='national'&&!validNationalCode(identifier)))throw new Error('شماره همراه یا کد ملی معتبر وارد کنید.');
        if(loginMethod==='otp'&&!otpStage){
          await identifierCall({action:'send',kind:identifierKind,identifier});
          if(formElement.isConnected)beginOtp(identifier);
          return;
        }
        if(loginMethod==='otp'&&Date.now()>=otpExpiresAt)throw new Error('مهلت کد به پایان رسیده است.');
        const result=await identifierCall({action:loginMethod==='password'?'password':'verify',kind:identifierKind,identifier,...(loginMethod==='password'?{password}:{token:normalizeDigits(form.get('token'))})});
        if(!formElement.isConnected)return;
        const {data,error}=await client.auth.setSession({access_token:result.access_token,refresh_token:result.refresh_token});
        if(error)throw error;
        resetOtp();await loadProfile(data.user);
      } else {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await loadProfile(data.user);
      }
    } catch (error) {
      feedback.innerHTML = message(friendlyAuthError(error),'auth-error');
    } finally {
      const currentButton = document.getElementById('auth-submit');
      if (currentButton) {
        currentButton.disabled = false;
        currentButton.textContent = mode === 'signup' ? 'ثبت‌نام و ارسال ایمیل تأیید' : loginMethod==='otp'?(otpStage?'تأیید و ورود':'دریافت رمز یک‌بارمصرف'):'ورود';
        updateLoginAvailability();if(otpStage)otpClock();
      }
    }
  }


  function recoveryRequest(email = '') {
    frame('<section class="auth-card"><h2>تعیین یا بازیابی رمز عبور</h2><p class="auth-muted">ایمیل حساب خود را وارد کنید تا لینک امن تعیین رمز ارسال شود.</p><div id="recovery-feedback" role="status"></div><form id="recovery-form" class="auth-form"><label for="recovery-email">ایمیل</label><input id="recovery-email" type="email" required autocomplete="email"><button class="auth-btn" type="submit">ارسال لینک تعیین رمز عبور</button></form><button type="button" id="recovery-back" class="register-link">بازگشت به ورود</button><button type="button" id="temporary-email-login" class="register-link">ورود موقت با ایمیل (کاربران فعلی)</button></section>');
    document.getElementById('recovery-email').value = email;
    document.getElementById('recovery-back').onclick = () => { mode='login'; loginMethod='email'; resetOtp(); authForm(); };
    document.getElementById('temporary-email-login').onclick = () => { mode='login'; loginMethod='email'; resetOtp(); authForm(); };
    document.getElementById('recovery-form').onsubmit = async event => {
      event.preventDefault();
      const button = event.currentTarget.querySelector('button');
      const feedback = document.getElementById('recovery-feedback');
      button.disabled = true;
      try {
        const { error } = await client.auth.resetPasswordForEmail(document.getElementById('recovery-email').value.trim(), {redirectTo:SITE_URL});
        if (error) throw error;
        feedback.innerHTML = message('اگر حساب واجد شرایط باشد، لینک تعیین رمز به ایمیل شما ارسال خواهد شد. صندوق ورودی و پوشه هرزنامه را بررسی کنید.','auth-success');
      } catch (error) {
        feedback.innerHTML = message(error.message || 'ارسال لینک ناموفق بود.','auth-error');
      } finally { button.disabled = false; }
    };
  }

  function showPasswordSetup() {
    passwordSetup = true;
    currentProfile = null;
    frame('<section class="auth-card"><h2>تعیین رمز عبور جدید</h2><p class="auth-muted">رمز جدید حساب خود را وارد کنید. حداقل ۸ کاراکتر؛ مطابق سیاست امنیتی سامانه.</p><div id="setup-feedback" role="status"></div><form class="auth-form" id="setup-form"><label for="new-password">رمز عبور جدید</label><input id="new-password" type="password" required minlength="8" autocomplete="new-password"><label for="confirm-password">تکرار رمز عبور</label><input id="confirm-password" type="password" required minlength="8" autocomplete="new-password"><button class="auth-btn" type="submit">ذخیره رمز عبور</button></form><button class="register-link" type="button" id="setup-cancel">انصراف و خروج</button></section>');
    document.getElementById('setup-cancel').onclick = signOut;
    document.getElementById('setup-form').onsubmit = async event => {
      event.preventDefault();
      const feedback = document.getElementById('setup-feedback');
      const button = event.currentTarget.querySelector('button');
      const password = document.getElementById('new-password').value;
      if (password !== document.getElementById('confirm-password').value) {
        feedback.innerHTML = message('رمز عبور و تکرار آن یکسان نیستند.','auth-error');
        return;
      }
      button.disabled = true;
      try {
        const { error } = await client.auth.updateUser({password});
        if (error) throw error;
        const {error:logoutError} = await client.auth.signOut({scope:'global'});
        if (logoutError) throw logoutError;
        passwordSetup = false;
        mode = 'login';
        authForm();
        document.getElementById('auth-feedback').innerHTML = message('رمز عبور تنظیم شد. اکنون با ایمیل و رمز جدید وارد شوید.','auth-success');
      } catch (error) {
        feedback.innerHTML = message(error.message || 'ذخیره رمز انجام نشد.','auth-error');
      } finally { button.disabled = false; }
    };
  }

  async function loadProfile(user) {
    frame('<section class="auth-card"><h2>در حال بررسی حساب…</h2><p class="auth-muted">وضعیت عضویت شما از پایگاه داده خوانده می‌شود.</p></section>');

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 15000);

    try {
      if (!user || !user.id) {
        throw new Error('شناسه کاربر در نشست احراز هویت موجود نیست.');
      }

      const { data: profile, error } = await client.from('profiles')
        .select('id,full_name,phone,student_code,role,approval_status')
        .eq('id', user.id)
        .abortSignal(controller.signal)
        .single();

      window.clearTimeout(timeoutId);
      if (error) throw error;
      if (!profile) {
        const missing = new Error('برای این حساب، ردیفی در جدول public.profiles پیدا نشد.');
        missing.code = 'PROFILE_NOT_FOUND';
        throw missing;
      }

      currentProfile = profile;
      if (profile.approval_status !== 'approved') {
        frame('<section class="auth-card"><h2>درخواست شما ثبت شده است</h2>' +
          message(profile.approval_status === 'rejected' ? 'درخواست عضویت شما تأیید نشده است. برای پیگیری با استاد تماس بگیرید.' : 'درخواست عضویت شما ثبت شده و در انتظار بررسی مدیر سامانه است. اگر هنوز ایمیل را تأیید نکرده‌اید، ابتدا لینک ارسال‌شده را باز کنید.','auth-success') +
          '<p class="auth-muted">نام: ' + esc(profile.full_name || user.email) + '<br>وضعیت: ' + esc(profile.approval_status || 'pending') + '</p><button class="auth-btn" id="signout-pending">خروج</button></section>');
        document.getElementById('signout-pending').onclick = signOut;
        return;
      }
      if (!['admin','teacher','student'].includes(profile.role)) {
        frame('<section class="auth-card"><h2>نقش حساب مشخص نیست</h2>' +
          message('پروفایل خوانده شد، اما نقش حساب در سامانه معتبر نیست. مدیر باید مقدار role را در جدول profiles بررسی کند.','auth-error') +
          '<button class="auth-btn" id="role-signout">خروج از حساب</button></section>');
        document.getElementById('role-signout').onclick = signOut;
        return;
      }
      if (profile.role === 'admin') return adminPanel();
      launchApp(profile);
    } catch (error) {
      window.clearTimeout(timeoutId);
      const timedOut = controller.signal.aborted || error?.name === 'AbortError';
      const code = error?.code ? ' (' + error.code + ')' : '';
      let explanation = 'در دریافت اطلاعات پروفایل حساب خطایی رخ داد.';
      if (timedOut) {
        explanation = 'درخواست خواندن پروفایل پس از ۱۵ ثانیه پاسخ نگرفت. ارتباط Supabase یا پاسخ‌دهی پایگاه داده باید بررسی شود.';
      } else if (error?.code === 'PGRST116' || error?.code === 'PROFILE_NOT_FOUND') {
        explanation = 'برای این حساب، پروفایل متناظر پیدا نشد. وجود ردیف کاربر در جدول public.profiles و Trigger ثبت‌نام باید بررسی شود.';
      } else if (error?.code === '42501') {
        explanation = 'دسترسی خواندن پروفایل رد شد. مجوزها و سیاست RLS جدول public.profiles باید بررسی شوند.';
      } else if (error?.code === '42P01') {
        explanation = 'جدول public.profiles پیدا نشد. وضعیت migration پایه باید بررسی شود.';
      } else if (String(error?.message || '').toLowerCase().includes('failed to fetch')) {
        explanation = 'مرورگر نتوانست به سرویس Supabase وصل شود. وضعیت پروژه و اتصال شبکه را بررسی کنید.';
      }

      const detail = (error?.message || String(error || 'Unknown error')) + code;
      frame('<section class="auth-card"><h2>بررسی حساب تکمیل نشد</h2>' +
        message(explanation,'auth-error') +
        '<p class="auth-muted" style="direction:ltr;text-align:left;overflow-wrap:anywhere">جزئیات فنی: ' + esc(detail) + '</p>' +
        '<div class="auth-actions"><button class="auth-btn" id="retry-profile">تلاش مجدد</button><button class="auth-btn" id="profile-signout">خروج از حساب</button></div></section>');
      document.getElementById('retry-profile').onclick = () => loadProfile(user);
      document.getElementById('profile-signout').onclick = signOut;
    }
  }

  function launchApp(profile) {
    document.querySelector('.auth-logout')?.remove();
    document.getElementById('prototype-data-notice')?.remove();
    if (window.HTechLMS && typeof window.HTechLMS.mount === 'function') {
      window.HTechLMS.mount(profile, client);
      return;
    }
    frame('<section class="auth-card"><h2>بخش آموزشی بارگذاری نشد</h2>' +
      message('فایل رابط سامانه آموزشی در دسترس نیست. صفحه را تازه‌سازی کنید.','auth-error') +
      '<button class="auth-btn" id="retry-lms">تلاش مجدد</button></section>');
    document.getElementById('retry-lms').onclick = () => location.reload();
  }

  async function adminPanel() {
    frame(`
      <section class="auth-card auth-admin">
        <span class="auth-eyebrow">مدیریت عضویت‌ها</span><h2>درخواست‌های ثبت‌نام دانشجویان</h2>
        <p class="auth-muted">درخواست‌های جدید پس از ثبت‌نام در این فهرست قرار می‌گیرند. دانشجو باید ابتدا لینک ایمیل را تأیید کند؛ سپس مدیر عضویت او را تأیید می‌کند. تأیید عضویت به‌تنهایی جایگزین تأیید ایمیل نیست.</p>
        <div id="pending-list">${message('در حال دریافت درخواست‌ها…')}</div>
        <div class="auth-actions" style="margin-top:20px">
          <button class="auth-btn" style="width:auto;background:#216b67" id="run-system-check">بررسی آمادگی سامانه</button>
          <button class="auth-btn" style="width:auto" id="open-teacher">ورود به پنل استاد</button>
          <button class="auth-btn" style="width:auto;background:#64748b" id="admin-signout">خروج</button>
        </div>
        <div id="system-check-result" style="margin-top:16px"></div>
      </section>`);
    document.getElementById('open-teacher').onclick = () => launchApp({...currentProfile,role:'teacher'});
    document.getElementById('admin-signout').onclick = signOut;
    document.getElementById('run-system-check').onclick = runSystemCheck;
    await refreshPending();
  }

  async function runSystemCheck() {
    const host = document.getElementById('system-check-result');
    const button = document.getElementById('run-system-check');
    if (!host) return;
    if (button) {
      button.disabled = true;
      button.textContent = 'در حال بررسی…';
    }
    host.innerHTML = message('در حال بررسی ساختار پایگاه داده و دسترسی‌ها…');
    try {
      const { data, error } = await client.rpc('htech_lms_registration_health');
      if (error) throw error;
      const checks = [
        ['جدول پروفایل‌ها', data.profiles_table],
        ['ستون‌های موردنیاز پروفایل', data.profile_columns],
        ['Trigger ثبت‌نام کاربران', data.signup_trigger],
        ['تابع ساخت پروفایل', data.signup_function],
        ['یکتایی کد دانشجویی', data.student_code_unique_index],
        ['امنیت RLS پروفایل‌ها', data.profiles_rls],
        ['سیاست‌های خواندن و تأیید پروفایل', data.profiles_policies],
        ['مجاز بودن نقش مدیر در ساختار پروفایل', data.admin_role_supported],
        ['پشتیبانی وضعیت approved در پروفایل', data.approved_status_supported],
        ['جداول آموزشی', Array.isArray(data.missing_lms_tables) && data.missing_lms_tables.length === 0],
        ['سیاست‌های RLS جداول آموزشی', Array.isArray(data.missing_lms_rls) && data.missing_lms_rls.length === 0],
        ['فضای ذخیره‌سازی خصوصی فایل‌ها', data.private_storage_bucket]
      ];
      const passed = checks.every(item => item[1] === true);
      host.innerHTML =
        '<div class="auth-msg ' + (passed ? 'auth-success' : 'auth-error') + '">' +
          (passed ? 'ساختار پایگاه داده برای ثبت‌نام و پنل آموزشی آماده است.' :
            'سامانه هنوز آماده پذیرش دانشجو نیست. موارد ناموفق را اصلاح کنید.') +
        '</div><ul style="line-height:2.2;padding-right:22px;margin:8px 0">' +
        checks.map(item => '<li>' + (item[1] ? '✓ ' : '✕ ') + esc(item[0]) + '</li>').join('') +
        '</ul>' +
        (data.missing_lms_tables?.length ? '<p>جداول موجود نیست: ' + esc(data.missing_lms_tables.join('، ')) + '</p>' : '') +
        (data.missing_lms_rls?.length ? '<p>RLS فعال نیست: ' + esc(data.missing_lms_rls.join('، ')) + '</p>' : '') +
        '<p class="auth-muted">این آزمون ساختار پایگاه داده را بررسی می‌کند؛ دریافت واقعی ایمیل تأیید باید جداگانه با یک ایمیل آزمایشی تست شود.</p>';
    } catch (error) {
      host.innerHTML = message(
        'آزمون آمادگی اجرا نشد. migration سوم باید در Supabase اجرا شده باشد. جزئیات: ' + friendlyAuthError(error),
        'auth-error'
      );
    } finally {
      const current = document.getElementById('run-system-check');
      if (current) {
        current.disabled = false;
        current.textContent = 'بررسی مجدد آمادگی سامانه';
      }
    }
  }

  async function refreshPending() {
    const host = document.getElementById('pending-list');
    if (!host) return;
    const { data, error } = await client.from('profiles')
      .select('id,full_name,phone,student_code,role,approval_status,created_at')
      .eq('approval_status','pending').order('created_at',{ascending:true});
    if (error) {
      host.innerHTML = message('دریافت فهرست ناموفق بود: ' + friendlyAuthError(error),'auth-error');
      return;
    }
    if (!data?.length) {
      host.innerHTML = message('در حال حاضر درخواست تأییدنشده‌ای وجود ندارد.','auth-success');
      return;
    }
    host.innerHTML = `<div style="overflow:auto"><table class="auth-table"><thead><tr><th>نام</th><th>کد دانشجویی</th><th>تلفن</th><th>عملیات</th></tr></thead><tbody>${data.map(p=>`
      <tr><td>${esc(p.full_name || '—')}</td><td>${esc(p.student_code || '—')}</td><td>${esc(p.phone || '—')}</td><td><div class="auth-actions"><button class="auth-approve" data-approve="${esc(p.id)}">تأیید</button><button class="auth-reject" data-reject="${esc(p.id)}">رد درخواست</button></div></td></tr>`).join('')}</tbody></table></div>`;
    host.querySelectorAll('[data-approve]').forEach(button => button.onclick = () => reviewProfile(button.dataset.approve,'approved'));
    host.querySelectorAll('[data-reject]').forEach(button => button.onclick = () => reviewProfile(button.dataset.reject,'rejected'));
  }

  async function reviewProfile(id, status) {
    const { error } = await client.from('profiles')
      .update({approval_status:status,reviewed_at:new Date().toISOString(),reviewed_by:currentProfile?.id || null})
      .eq('id',id);
    if (error) {
      const host = document.getElementById('pending-list');
      if (host) host.insertAdjacentHTML('afterbegin',message('ثبت تصمیم انجام نشد: '+friendlyAuthError(error),'auth-error'));
      return;
    }
    await refreshPending();
  }

  async function signOut() {
    await client.auth.signOut();
    currentProfile = null;
    passwordSetup = false;
    document.querySelector('.auth-logout')?.remove();
    document.getElementById('prototype-data-notice')?.remove();
    mode = 'login';
    loginMethod='email';resetOtp();
    authForm();
  }

  async function init() {
    try {
      if (!window.supabase?.createClient) {
        frame('<section class="auth-card"><h2>کتابخانه احراز هویت بارگذاری نشد</h2>' +
          message('اتصال به کتابخانه Supabase برقرار نشد. اتصال اینترنت یا دسترسی به jsDelivr را بررسی کنید.','auth-error') +
          '<button type="button" class="auth-btn" id="retry-auth">تلاش مجدد</button></section>');
        document.getElementById('retry-auth').onclick = () => location.reload();
        return;
      }
      const callback = new URLSearchParams(location.hash.slice(1));
      const incomingType = callback.get('type');
      const callbackError = callback.get('error') || new URLSearchParams(location.search).get('error');
      const wantsPassword = incomingType === 'recovery' || incomingType === 'invite';
      client = window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{
        auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}
      });
      checkLoginReady();
      client.auth.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY' && session?.user) {
          passwordSetup = true;
          setTimeout(() => { if (passwordSetup && !document.getElementById('setup-form')) showPasswordSetup(); }, 0);
        }
        if (event === 'SIGNED_OUT') {
          currentProfile = null;
          passwordSetup = false;
          document.querySelector('.auth-logout')?.remove();
          document.getElementById('prototype-data-notice')?.remove();
          mode = 'login';
          loginMethod='email';resetOtp();
          authForm();
        }
      });
      const { data, error } = await client.auth.getSession();
      if (callbackError) {
        history.replaceState(null,'',location.pathname);
        mode = 'login';
        authForm();
        document.getElementById('auth-feedback').innerHTML = message(
          'لینک تأیید یا ورود معتبر نیست یا منقضی شده است. دوباره لینک تأیید یا بازیابی رمز درخواست کنید.','auth-error');
        return;
      }
      if (error) {
        mode = 'login';
        authForm();
        document.getElementById('auth-feedback').innerHTML = message(friendlyAuthError(error),'auth-error');
        return;
      }
      if (wantsPassword && !data.session?.user) {
        history.replaceState(null,'',location.pathname);
        recoveryRequest();
        document.getElementById('recovery-feedback').innerHTML = message('لینک بازیابی معتبر نیست یا منقضی شده است. لینک جدید درخواست کنید.','auth-error');
        return;
      }
      if (data.session?.user) {
        if (wantsPassword || passwordSetup) {
          history.replaceState(null,'',location.pathname);
          showPasswordSetup();
        } else {
          await loadProfile(data.session.user);
        }
      } else {
        mode = 'login';
        authForm();
      }
    } catch (error) {
      frame('<section class="auth-card"><h2>اتصال سامانه با مشکل روبه‌رو شد</h2>' +
        message(friendlyAuthError(error),'auth-error') +
        '<button type="button" class="auth-btn" id="retry-auth">تلاش مجدد</button></section>');
      document.getElementById('retry-auth').onclick = () => location.reload();
    }
  }

  init();
})();
