'use strict';

(() => {
  const shoe = '/products/aeris-01/';
  const socks = '/products/crew-socks/';
  const products = {
    111: ['Aeris 01','Glacier / 8',185,shoe,'glacier'],
    113: ['Aeris 01','Carbon / 8',190,shoe,'carbon'],
    114: ['Aeris 01','Carbon / 9',190,shoe,'carbon'],
    211: ['Strata Crew Socks','',18,socks,'crew-socks']
  };
  const originalFetch = fetch.bind(window);
  const usd = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
  const storageKey = 'strata-demo-bag';
  let bag = {};
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey)||'{}');
    for (const [id,count] of Object.entries(stored)) {
      if (Object.hasOwn(products,id) && Number.isInteger(count) && count>0 && count<=99) bag[id]=count;
    }
  } catch {}

  function bagMarkup() {
    const entries = Object.entries(bag);
    const count = entries.reduce((total,[,quantity])=>total+quantity,0);
    if (!count) return '<div data-bag-content data-bag-count="0"><div class="empty"><h2>Your bag is empty</h2><a class="btn" href="/#lineup">Explore the lineup</a></div></div>';
    let subtotal = 0;
    const rows = entries.map(([id,quantity]) => {
      const [title,variant,price,url,image] = products[id];
      subtotal += price*quantity;
      return '<article class="bag-item"><a class="cart-image frame" href="'+url+'"><img src="/assets/'+image+'-600.webp" width="100" height="100" alt=""></a><div class="bag-details"><a href="'+url+'"><strong>'+title+'</strong></a><div class="muted">'+variant+'</div><a class="under micro" href="/cart/" data-remove="'+id+'">Remove</a></div><div class="price bag-price">'+quantity+' × '+usd.format(price)+'</div></article>';
    }).join('');
    return '<div data-bag-content data-bag-count="'+count+'"><form class="bag-form" data-cart-form><div class="bag-items">'+rows+'</div><div class="bag-total stack"><div class="between price"><strong>Subtotal</strong><strong>'+usd.format(subtotal)+'</strong></div><p class="muted" role="status">Demo only. No payment is collected.</p><p class="form-error" role="status"></p><button class="btn" name="checkout">Preview checkout</button><a class="under" href="/cart/">View bag</a></div></form></div>';
  }

  function searchProducts(q) {
    return [['Aeris 01',shoe,'glacier'],['Strata Crew Socks',socks,'crew-socks']]
      .filter(([title])=>title.toLowerCase().includes(q.toLowerCase()))
      .map(([title,url,image])=>({title,url,image:'/assets/'+image+'-600.webp'}));
  }

  window.fetch = async (input,options) => {
    const url = new URL(input instanceof Request ? input.url : input,location.origin);
    if (url.origin!==location.origin) return originalFetch(input,options);
    if (url.pathname==='/search/suggest.json') return Response.json({resources:{results:{products:searchProducts(url.searchParams.get('q')||'')}}});
    if (!/^\/cart\/(add|change)\.js$/.test(url.pathname)) return originalFetch(input,options);
    const params = new URLSearchParams(options?.body);
    const id = params.get('id');
    if (!Object.hasOwn(products,id)) return Response.json({status:422,description:'This option is unavailable.'},{status:422});
    if (url.pathname.endsWith('/add.js')) bag[id]=Math.min(99,(bag[id]||0)+Math.max(1,parseInt(params.get('quantity'),10)||1));
    else delete bag[id];
    try { sessionStorage.setItem(storageKey,JSON.stringify(bag)); } catch {}
    return Response.json({sections:{'cart-drawer':bagMarkup()}});
  };

  document.addEventListener('submit',event=>{
    const form = event.target;
    if (form.matches('[data-cart-form]') && event.submitter?.name==='checkout') {
      event.preventDefault();
      form.querySelector('.bag-total .muted').textContent='You reached the checkout step. This sample storefront does not place orders.';
    } else if (form.matches('form[action="/contact"]')) {
      event.preventDefault();
      let message = form.querySelector('[data-demo-message]');
      if (!message) {
        message=document.createElement('p');
        message.setAttribute('data-demo-message','');
        message.setAttribute('role','status');
        form.append(message);
      }
      message.textContent='This is a sample storefront. Your information was not sent.';
    }
  });

  document.addEventListener('DOMContentLoaded',()=>{
    const html = bagMarkup();
    document.querySelectorAll('[data-bag-content]').forEach(element=>{element.outerHTML=html;});
    const count = Object.values(bag).reduce((total,quantity)=>total+quantity,0);
    document.querySelectorAll('[data-count]').forEach(element=>{element.textContent=count;});
    const field=document.querySelector('.search-page input[name="q"]');
    const query=new URLSearchParams(location.search).get('q');
    if (!field || !query) return;
    field.value=query;
    const list=document.createElement('div');
    list.className='stack space';
    const matches=searchProducts(query);
    if (!matches.length) list.textContent='No products match your search.';
    for (const item of matches) {
      const link=document.createElement('a');
      link.href=item.url;
      link.className='suggestion row';
      link.textContent=item.title;
      list.append(link);
    }
    field.form.after(list);
  },{once:true});
})();
