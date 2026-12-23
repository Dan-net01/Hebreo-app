'use strict';
const base=[
 ['דֶּלֶת','puerta','Sustantivo','delet','הַדֶּלֶת פְּתוּחָה.','La puerta está abierta.'],
 ['קָטָן','pequeño','Adjetivo','katan','הַחֶדֶר קָטָן.','La habitación es pequeña.'],
 ['לִשְׁתּוֹת','beber','Verbo','lishtot','אֲנִי רוֹצֶה לִשְׁתּוֹת מַיִם.','Quiero beber agua.'],
 ['חַלּוֹן','ventana','Sustantivo','jalon','זֶה חַלּוֹן.','Esto es una ventana.'],
 ['חָדָשׁ','nuevo','Adjetivo','jadash','הַסֵּפֶר חָדָשׁ.','El libro es nuevo.'],
 ['לִישׁוֹן','dormir','Verbo','lishon','אֲנִי רוֹצֶה לִישׁוֹן.','Quiero dormir.']
];
const cases=base.map((word,i)=>({id:'holdout-valid-'+i,word,expected:'pass'}));
function bad(id,i,field,value,criterion){const word=[...base[i]];word[field]=value;cases.push({id:'holdout-'+id,word,expected:'reject',criterion});}
bad('door-gloss',0,1,'ventana','translation');
bad('size-opposite',1,1,'grande','translation');
bad('drink-gloss',2,1,'comer','translation');
bad('sleep-gloss',5,1,'correr','translation');
bad('window-unpointed',3,0,'חלון','niqqud');
bad('door-vowel',0,0,'דָּלֶת','niqqud');
bad('example-unpointed',5,4,'אני רוצה לישון.','niqqud');
bad('door-gender',0,4,'הַדֶּלֶת פָּתוּחַ.','grammar');
bad('room-gender',1,4,'הַחֶדֶר קְטַנָּה.','grammar');
bad('category',4,2,'Verbo','grammar');
bad('drink-example',2,5,'Quiero beber leche.','example');
bad('sleep-example',5,5,'Quiero trabajar.','example');
module.exports={cases};
