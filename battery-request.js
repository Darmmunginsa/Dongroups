(function(){'use strict';
const form=document.getElementById('serviceForm'),brand=document.getElementById('brand'),model=document.getElementById('model'),brandText=document.getElementById('brandCustom'),modelText=document.getElementById('modelCustom'),scope=document.getElementById('batteryFormScope'),search=document.getElementById('modelSearch');
function sync(){const emergency=document.getElementById('s5').checked||document.getElementById('s6').checked,onlyEmergency=emergency&&!document.getElementById('s1').checked&&!document.getElementById('s2').checked;scope.hidden=!emergency;
if(onlyEmergency){const b=brandText.value||(brand.value&&brand.value!=='__other__'?brand.value:''),m=modelText.value||(model.value&&model.value!=='__other__'?model.value:'');brand.value='__other__';brand.dispatchEvent(new Event('change'));model.value='__other__';// Do not focus or erase an existing field when switching service categories.
brandText.value=b;modelText.value=m;brandText.disabled=false;modelText.disabled=false;brandText.closest('.request-field').hidden=false;modelText.closest('.request-field').hidden=false;}
brand.closest('.request-field').hidden=onlyEmergency;model.closest('.request-field').hidden=onlyEmergency;search.closest('.request-field').hidden=onlyEmergency;
if(!onlyEmergency){brandText.disabled=brand.value!=='__other__';modelText.disabled=model.value!=='__other__';brandText.closest('.request-field').hidden=brandText.disabled;modelText.closest('.request-field').hidden=modelText.disabled;}
}
form.querySelectorAll('input[name="service"]').forEach(input=>input.addEventListener('change',sync));form.addEventListener('reset',()=>setTimeout(sync,10));sync();
})();