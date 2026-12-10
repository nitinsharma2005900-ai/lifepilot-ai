// A URL hash changes before the application's hashchange handler renders its page.
// Wait for the visible navigation state rather than depending on machine speed.
exports.readyRoute=page=>page.waitForFunction(()=>{
  const route=location.hash.slice(1);
  if(!route)return !!document.getElementById('page');
  if(route==='welcome')return document.title.startsWith('Design Your Future')&&!!document.querySelector('.landing');
  return document.querySelector('.sidebar a[aria-current="page"]')?.getAttribute('href')==='#'+route;
});
