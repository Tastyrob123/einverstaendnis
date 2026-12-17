// Was beim Laden unter dem ersten Bild liegt, schwebt beim Hereinscrollen an seinen Platz.
(function(){
  if(!('IntersectionObserver' in window)||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  var h=innerHeight,els=document.querySelectorAll('.inhalt>section,.inhalt>.rueck,.karte');
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('da');io.unobserve(e.target)}})},{rootMargin:'0px 0px -8% 0px'});
  els.forEach(function(el){if(el.getBoundingClientRect().top>h*0.92){el.classList.add('auf');io.observe(el)}});
})();
