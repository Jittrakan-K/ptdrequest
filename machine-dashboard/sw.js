/* Machine Repair service worker: only shows pop-up notifications and opens the job on tap. No caching. */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const id=e.notification.data&&e.notification.data.id;
  e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(list=>{
    const c=list.find(w=>w.url.includes('/machine-dashboard/'));
    if(c){c.postMessage({open:id});return c.focus();}
    return self.clients.openWindow('./index.html'+(id?'#j='+encodeURIComponent(id):''));
  }));
});
