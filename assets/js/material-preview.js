/* HTech Learn — secure learning-material preview
 * Uses the authenticated Supabase client and signed URLs from the private bucket.
 */
(() => {
  'use strict';

  const BUCKET = 'htech-course-files';
  const CLIENT_KEY = '__HTECH_LMS_CLIENT__';
  const STYLE_ID = 'htech-material-preview-styles';
  let busy = false;

  if (window.supabase && typeof window.supabase.createClient === 'function') {
    const originalCreateClient = window.supabase.createClient.bind(window.supabase);
    window.supabase.createClient = (...args) => {
      const client = originalCreateClient(...args);
      window[CLIENT_KEY] = client;
      return client;
    };
  }

  function addStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '.htech-preview-btn{border:1px solid #c7a64b!important;background:#fff!important;color:#142b46!important;border-radius:10px!important;padding:9px 14px!important;font:inherit!important;font-size:12px!important;cursor:pointer!important}',
      '.htech-preview-btn:hover{background:#fbf7e9!important}',
      '.htech-preview-overlay{position:fixed;inset:0;z-index:99999;background:rgba(8,20,35,.78);display:flex;align-items:center;justify-content:center;padding:18px}',
      '.htech-preview-dialog{width:min(1080px,96vw);height:min(850px,92vh);background:#fff;border-radius:16px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 80px rgba(0,0,0,.35)}',
      '.htech-preview-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 18px;background:#142b46;color:#fff}',
      '.htech-preview-head strong{font-size:14px;line-height:1.8}',
      '.htech-preview-close{border:1px solid rgba(255,255,255,.35);background:transparent;color:#fff;border-radius:8px;padding:7px 12px;cursor:pointer;font:inherit}',
      '.htech-preview-body{flex:1;min-height:0;background:#f4f6f9;display:flex;align-items:center;justify-content:center}',
      '.htech-preview-body iframe{width:100%;height:100%;border:0;background:#fff}',
      '.htech-preview-body img{max-width:100%;max-height:100%;object-fit:contain}',
      '.htech-preview-body video{width:100%;height:100%;background:#111}',
      '.htech-preview-message{padding:28px;text-align:center;color:#26384b;line-height:2}',
      '.htech-preview-message a{display:inline-block;margin-top:12px;background:#142b46;color:#fff;padding:10px 18px;border-radius:9px;text-decoration:none}',
      '.htech-material-release-hint{margin:14px 0;padding:13px 16px;border:1px solid #e6d8a8;background:#fffaf0;color:#6b5720;border-radius:12px;font-size:12px;line-height:2}',
      '@media(max-width:640px){.htech-preview-overlay{padding:6px}.htech-preview-dialog{width:100%;height:94vh;border-radius:10px}.htech-preview-head{padding:10px 12px}}'
    ].join('');
    document.head.appendChild(style);
  }

  function closePreview() {
    const overlay = document.querySelector('.htech-preview-overlay');
    if (overlay) overlay.remove();
    document.body.style.overflow = '';
  }

  function showPreview(title, bodyHtml) {
    closePreview();
    addStyles();
    const overlay = document.createElement('div');
    overlay.className = 'htech-preview-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'پیش‌نمایش منبع آموزشی');
    overlay.innerHTML =
      '<section class="htech-preview-dialog" dir="rtl">' +
        '<header class="htech-preview-head"><strong>' + escapeHtml(title || 'پیش‌نمایش منبع آموزشی') + '</strong>' +
        '<button type="button" class="htech-preview-close" data-preview-close>بستن</button></header>' +
        '<div class="htech-preview-body">' + bodyHtml + '</div></section>';
    overlay.addEventListener('click', event => {
      if (event.target === overlay || event.target.closest('[data-preview-close]')) closePreview();
    });
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[ch]));
  }

  function safeHttpUrl(value) {
    let parsed;
    try { parsed = new URL(value); } catch (_) { throw new Error('نشانی منبع معتبر نیست.'); }
    if (!['https:', 'http:'].includes(parsed.protocol)) {
      throw new Error('فقط نشانی‌های HTTP و HTTPS برای پیش‌نمایش مجاز هستند.');
    }
    return parsed.href;
  }

  async function openMaterialPreview(id) {
    if (busy) return;
    busy = true;
    try {
      const client = window[CLIENT_KEY];
      if (!client) throw new Error('اتصال به پایگاه داده برقرار نیست؛ صفحه را تازه‌سازی کنید.');
      const { data: material, error } = await client.from('materials')
        .select('id,title,material_type,storage_path,external_url')
        .eq('id', id)
        .single();
      if (error) throw error;
      if (!material) throw new Error('منبع پیدا نشد یا دسترسی آن آزاد نیست.');

      if (material.material_type === 'link' || material.material_type === 'video') {
        const externalUrl = safeHttpUrl(material.external_url || '');
        if (material.material_type === 'link') {
          showPreview(material.title,
            '<div class="htech-preview-message">این منبع در یک وب‌سایت دیگر قرار دارد.<br>' +
            '<a href="' + escapeHtml(externalUrl) + '" target="_blank" rel="noopener noreferrer">باز کردن منبع در زبانه جدید</a></div>');
        } else {
          showPreview(material.title,
            '<iframe src="' + escapeHtml(externalUrl) + '" title="' + escapeHtml(material.title) +
            '" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>');
        }
        return;
      }

      if (material.material_type !== 'file' || !material.storage_path) {
        throw new Error('این نوع منبع پیش‌نمایش فایل ندارد.');
      }

      const { data: signed, error: signedError } = await client.storage
        .from(BUCKET).createSignedUrl(material.storage_path, 1800);
      if (signedError) throw signedError;
      const url = safeHttpUrl(signed && signed.signedUrl);
      const path = material.storage_path.toLowerCase();
      if (path.endsWith('.pdf')) {
        showPreview(material.title,
          '<iframe src="' + escapeHtml(url) + '#toolbar=1&navpanes=0" title="' + escapeHtml(material.title) + '"></iframe>');
      } else if (/\.(png|jpe?g|webp|gif)$/i.test(path)) {
        showPreview(material.title, '<img src="' + escapeHtml(url) + '" alt="' + escapeHtml(material.title) + '">');
      } else if (path.endsWith('.mp4')) {
        showPreview(material.title,
          '<video controls playsinline preload="metadata"><source src="' + escapeHtml(url) +
          '" type="video/mp4">مرورگر شما از پخش ویدئو پشتیبانی نمی‌کند.</video>');
      } else {
        showPreview(material.title,
          '<div class="htech-preview-message">پیش‌نمایش مستقیم این قالب در مرورگر پشتیبانی نمی‌شود؛ فایل را دریافت و با نرم‌افزار مناسب باز کنید.<br>' +
          '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer" download>دریافت فایل</a></div>');
      }
    } catch (error) {
      showPreview('خطا در نمایش منبع',
        '<div class="htech-preview-message">' + escapeHtml(error.message || 'نمایش منبع ناموفق بود.') + '</div>');
    } finally {
      busy = false;
    }
  }

  function enhanceMaterials() {
    const root = document.getElementById('app');
    if (!root) return;

    root.querySelectorAll('button[data-action="open-material"][data-id]').forEach(downloadButton => {
      const id = downloadButton.getAttribute('data-id');
      if (!id || Array.from(downloadButton.parentElement.querySelectorAll('[data-preview-material]'))
        .some(button => button.getAttribute('data-preview-material') === id)) return;
      const previewButton = document.createElement('button');
      previewButton.type = 'button';
      previewButton.className = 'htech-preview-btn';
      previewButton.textContent = 'پیش‌نمایش';
      previewButton.setAttribute('data-preview-material', id);
      downloadButton.insertAdjacentElement('afterend', previewButton);
    });

    const content = root.querySelector('.lms-content');
    if (content && content.textContent.includes('هنوز منبعی برای شما آزاد نشده است.') &&
        !content.querySelector('.htech-material-release-hint')) {
      const empty = Array.from(content.querySelectorAll('.lms-empty')).find(node =>
        node.textContent.includes('هنوز منبعی برای شما آزاد نشده است.'));
      if (empty) {
        const hint = document.createElement('div');
        hint.className = 'htech-material-release-hint';
        hint.textContent = 'اگر انتظار دارید منبعی اینجا نمایش داده شود، از استاد بخواهید انتشار منبع را فعال کند و در صورت اتصال منبع به جلسه، وضعیت آن جلسه را در پنل مدرس روی «برگزار شده» قرار دهد. سپس صفحه را به‌روزرسانی کنید.';
        empty.insertAdjacentElement('afterend', hint);
      }
    }
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-preview-material]');
    if (button) {
      event.preventDefault();
      openMaterialPreview(button.getAttribute('data-preview-material'));
    } else if (event.target.closest('[data-preview-close]')) {
      closePreview();
    }
  });

  function start() {
    addStyles();
    const root = document.getElementById('app');
    if (!root) return;
    const observer = new MutationObserver(enhanceMaterials);
    observer.observe(root, { childList: true, subtree: true });
    enhanceMaterials();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
