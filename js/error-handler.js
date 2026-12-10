
'use strict';
window.addEventListener('error',function(e){var b=document.getElementById('errbox');if(b){b.style.display='block';b.textContent='Something went wrong: '+(e.message||'unknown error')+'. Try reloading the page.';}});
