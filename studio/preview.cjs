const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { Liquid } = require('liquidjs');

const base = path.resolve(__dirname, '../Strata');
const read = file => fs.readFileSync(path.join(base,file),'utf8');
const json = file => JSON.parse(read(file));
const clean = s => s.replace(/{% schema %}[\s\S]*?{% endschema %}/g,'')
  .replace(/{% form '([^']+)'([^%]*)%}/g,(_, kind,args)=>{
    const className = args.match(/class:\s*'([^']+)'/)?.[1] || '';
    const flags = ['data-ajax','data-buy'].filter(flag=>args.includes(flag)).join(' ');
    return '<form method="post" action="'+(kind==='product'?'/cart/add':'/contact')+'" class="'+className+'" '+flags+'>';
  })
  .replace(/{% endform %}/g,'</form>')
  .replace(/{% render block %}/g,'')
  .replace(/{% (?:paginate [^%]*|endpaginate) %}/g,'');
const defaults = settings => Object.fromEntries((settings || []).map(s=>[s.id,s.default]));
const snippetRoot = path.join(__dirname, 'mock-snippets');
fs.mkdirSync(snippetRoot,{recursive:true});
for (const name of fs.readdirSync(path.join(base,'snippets'))) {
  fs.writeFileSync(path.join(snippetRoot,name),clean(read('snippets/'+name)));
}
const engine = new Liquid({ root:snippetRoot, extname:'.liquid' });
engine.registerFilter('asset_url', string => '/assets/'+string);
engine.registerFilter('stylesheet_tag', string => '<link rel="stylesheet" href="'+string+'">');
engine.registerFilter('image_url', image => image?.src || '');
engine.registerFilter('image_tag', url => '<img src="'+url+'" alt="" width="1254" height="1254">');
engine.registerFilter('money', cents => '$'+(Number(cents || 0)/100).toFixed(2));
engine.registerFilter('money_with_currency', cents => '$'+(Number(cents || 0)/100).toFixed(2)+' USD');
engine.registerFilter('default_errors', ()=>'');
engine.registerFilter('metafield_tag', value => value?.value || '');
engine.registerFilter('payment_type_svg_tag', ()=>'');
engine.registerFilter('structured_data', ()=> '{}');
engine.registerFilter('placeholder_svg_tag', ()=>'<div class="placeholder"></div>');
engine.registerFilter('t', key=>json('locales/en.default.json').general[key.split('.')[1]] || key);
const settings = Object.assign({},...json('config/settings_schema.json').map(group=>defaults(group.settings)));
const routes = { root_url:'/',cart_url:'/cart',search_url:'/search',all_products_collection_url:'/collections/all',predictive_search_url:'/search/suggest',product_recommendations_url:'/recommendations/products'};
let itemCount = 0;
let cartItem = null;
const variants = [{id:111,title:'Glacier / 8',options:['Glacier','8'],price:18500,sku:'A01-G8',available:true,featured_media:{id:1}},{id:112,title:'Glacier / 9',options:['Glacier','9'],price:18500,sku:'A01-G9',available:false,featured_media:{id:1}},{id:113,title:'Carbon / 8',options:['Carbon','8'],price:19000,sku:'A01-C8',available:true,featured_media:{id:2}},{id:114,title:'Carbon / 9',options:['Carbon','9'],price:19000,sku:'A01-C9',available:true,inventory_management:'shopify',inventory_policy:'deny',inventory_quantity:2,featured_media:{id:2}}];
const media = ['glacier','carbon','detail','run'].map((name,index)=>({id:index+1,position:index+1,media_type:'image',preview_image:{src:'/assets/'+name+'.webp'}}));
const product = {id:44,title:'Aeris 01',type:'Performance running',url:'/products/aeris-01',featured_image:media[0].preview_image,featured_media:media[0],images:media.map(m=>m.preview_image),media,variants,selected_or_first_available_variant:variants[0],price:18500,available:true,description:'<p>The Aeris 01 pairs an open-knit upper with a sculpted rocker sole for daily road runs. Thin metallic overlays support the midfoot while the flexible mesh leaves room for the forefoot to move.</p><p>Shown in Glacier / Cobalt with polished silver overlays and black rubber at the points of contact.</p>',metafields:{custom:{subtitle:{value:'A daily running shoe with an open-knit upper and a curved foam sole.'},features:{value:['Ventilated open-knit upper','Foam rocker midsole','Rubber at the heel and forefoot']},fit_and_care:{value:'<p>Use your usual running shoe size as a starting point. Brush off dry dirt, then spot clean with a damp cloth and air dry.</p>'},detail_image:{value:{src:'/assets/detail.webp'}},detail_heading:{value:'Open-knit construction'},detail_copy:{value:'<p>Fine mesh lets air move through the upper. A thin molded frame follows the midfoot, where it gives the mesh extra support.</p>'}}},options_with_values:[{name:'Color',values:['Glacier','Carbon']},{name:'Size',values:['8','9']}]};
const accessory = {
  id:45, title:'Strata Crew Socks', type:'Running accessories', url:'/products/crew-socks',
  featured_image:{src:'/assets/crew-socks.webp'}, has_only_default_variant:true,
  requires_selling_plan:false, available:true, price:1800, selected_or_first_available_variant:{id:211, available:true},
  description:'<p>Rib-knit running socks with a cushioned footbed and a cobalt stripe.</p>'
};
accessory.media = [{id:201,position:1,media_type:'image',preview_image:accessory.featured_image}];
accessory.featured_media = accessory.media[0];
function context(type, currentProduct=product) {
  const lineProduct = cartItem === '211' ? accessory : product;
  const lineVariant = lineProduct === accessory ? accessory.selected_or_first_available_variant : (variants.find(value=>String(value.id)===cartItem) || variants[0]);
  const total = itemCount * lineVariant.price || itemCount * lineProduct.price;
  return {
    settings:{...settings,size_guide:{title:'Aeris 01 fit guide',url:'/pages/size-guide',content:'<p>Choose your regular running shoe size. Measure both feet while standing and leave room for your longest toe.</p>'},contact:{url:'/pages/contact'}}, routes, product:currentProduct, page_title:'Strata', page:{title:'Contact',content:'<p>Send the studio a message about your order, fit, or delivery.</p>'},
    current_page:1, request:{locale:{iso_code:'en'},page_type:type},
    shop:{name:'Strata', policies:[], enabled_payment_types:[], shipping_policy:{body:'Sample policy',url:'/policies/shipping-policy'},refund_policy:{body:'Sample policy',url:'/policies/refund-policy'}},
    collections:{ all:{ products_count:0, products:[], url:routes.all_products_collection_url } },
    cart:{item_count:itemCount,'empty?':itemCount===0,items:itemCount ? [{product:lineProduct,variant:lineVariant,url:lineProduct.url,image:lineProduct.featured_image,quantity:itemCount,key:'item-one',final_line_price:total,url_to_remove:'/cart/change?quantity=0'}] : [],total_price:total},
  };
}
async function section(id, config, global, index) {
  const file = read('sections/'+config.type+'.liquid');
  const schema = JSON.parse(file.match(/{% schema %}([\s\S]*?){% endschema %}/)[1]);
  const blocks = (config.block_order || []).map(key=>{
    const block = config.blocks[key];
    return {id:key,type:block.type,settings:{...defaults(schema.blocks.find(b=>b.type===block.type).settings),...block.settings}};
  });
  return '<div class="shopify-section '+(schema.class||'')+'" id="shopify-section-'+id+'">'+
    await engine.parseAndRender(clean(file),{...global,section:{id,index,blocks,settings:{...defaults(schema.settings),...config.settings}}})+'</div>';
}
async function group(name, global) {
  const set = json('sections/'+name+'.json');
  return (await Promise.all(set.order.map(key=>section(key,set.sections[key],global)))).join('');
}
async function render(name, currentProduct) {
  const global = context(name,currentProduct);
  Object.assign(engine.options.globals,global);
  const template = json('templates/'+name+'.json');
  if (name==='product' && global.product.id===product.id && fs.existsSync(path.join(base,'assets/crew-socks.webp'))) {
    template.sections.accessories.settings = { products:[accessory] };
  }
  const page = (await Promise.all(template.order.filter(key=>template.sections[key].type!=='related').map((key,index)=>section(key,template.sections[key],global,index+1)))).join('');
  const templateLayout = read('layout/theme.liquid')
    .replace("{% sections 'header-group' %}",await group('header-group',global))
    .replace("{% sections 'footer-group' %}",await group('footer-group',global))
    .replace("{% render 'panels' %}",clean(read('snippets/panels.liquid')));
  return engine.parseAndRender(templateLayout,{...global,content_for_layout:page});
}

const server = http.createServer(async (req,res)=>{
  try {
    const url = new URL(req.url,'http://localhost');
    if (url.pathname.startsWith('/assets/')) {
      const suffix = path.extname(url.pathname);
      const type = {'.css':'text/css','.js':'text/javascript','.webp':'image/webp','.woff2':'font/woff2'}[suffix];
      res.setHeader('Content-Type',type || 'application/octet-stream');
      fs.createReadStream(path.join(base,'assets',path.basename(url.pathname))).pipe(res);
    } else if (url.pathname.startsWith('/cart/') && url.pathname.endsWith('.js')) {
      let body='';
      for await (const chunk of req) body+=chunk;
      const params = new URLSearchParams(body);
      if (url.pathname.endsWith('add.js')) {
        cartItem=params.get('id');
        itemCount+=Number(params.get('quantity') || 1);
      }
      else itemCount=Number(params.get('quantity') ?? params.get('updates[item-one]') ?? 0);
      const bodyHtml = await engine.parseAndRender(clean(read('snippets/bag.liquid')),{...context('cart'),drawer:true});
      res.setHeader('Content-Type','application/json');
      res.end(JSON.stringify({sections:{'cart-drawer':bodyHtml}}));
    } else if (url.searchParams.get('section_id') === 'quick-product') {
      const file = clean(read('sections/quick-product.liquid')).replace("{% render 'buy', item: product, key: section.id %}",clean(read('snippets/buy.liquid')).replaceAll('item.','product.'));
      res.end(await engine.parseAndRender(file,{...context('product'),section:{id:'quick-product'}}));
    } else {
      const name = {'/':'index','/products/aeris-01':'product','/products/crew-socks':'product','/pages/contact':'page.contact','/pages/size-guide':'page.size-guide','/policies/shipping-policy':'page.shipping-returns','/policies/refund-policy':'page.shipping-returns','/cart':'cart'}[url.pathname] || '404';
      res.setHeader('Content-Type','text/html');
      res.end(await render(name,url.pathname==='/products/crew-socks'?accessory:product));
    }
  } catch(error) {
    console.error(error);
    res.statusCode=500;
    res.end(String(error));
  }
});
server.renderFixture = (name, fixture) => render(name, fixture === 'socks' ? accessory : product);
module.exports = server;
if (require.main === module) server.listen(Number(process.env.STRATA_PREVIEW_PORT || 4173),'127.0.0.1');
