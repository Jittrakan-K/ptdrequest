/* Start page: hold the loader 3 s, live clock, and the pick animation before opening a system */
(function(){
  var loader=document.getElementById('loadingpage'),clock=document.getElementById('clock');
  setTimeout(function(){loader.hidden=true;document.body.classList.add('in');},3000);

  var tf=new Intl.DateTimeFormat('en-GB',{hour:'2-digit',minute:'2-digit',hour12:false}),
      df=new Intl.DateTimeFormat('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
  function tick(){var d=new Date();document.getElementById('cT').textContent=tf.format(d);document.getElementById('cD').textContent=df.format(d);clock.dateTime=d.toISOString();}
  tick();setInterval(tick,10000);

  var still=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('a.card').forEach(function(card){
    card.addEventListener('click',function(e){
      if(still||e.ctrlKey||e.metaKey||e.shiftKey||e.button)return; // new tab / reduced motion: open right away
      e.preventDefault();
      card.classList.add('pick');card.parentNode.classList.add('leaving');
      setTimeout(function(){location.href=card.href;},650);
    });
  });
  // back button restores the page from cache: clear the picked state
  window.addEventListener('pageshow',function(e){
    if(!e.persisted)return;
    document.querySelectorAll('.pick').forEach(function(c){c.classList.remove('pick');});
    document.querySelector('.cards').classList.remove('leaving');
  });
})();
// phones: no pinch zoom; iOS Safari ignores user-scalable=no, so cancel its gesture events too
['gesturestart','gesturechange','gestureend'].forEach(t=>document.addEventListener(t,e=>e.preventDefault(),{passive:false}));
