export const catalog=[
 ['Apex S','Sport',0x2ba9a0,1450,340,290,1.0,0],['Ridge 4','Off-road',0xb58348,2250,270,190,.78,1],
 ['Huracán','Supercar',0xe2b62e,1420,610,325,1.1,0],['Aventador','Supercar',0xb22f32,1580,690,350,1.06,0],
 ['911 GT3 RS','Sport',0xa4bdc5,1420,518,315,1.16,0],['911 Turbo S','Sport',0x547ca2,1600,640,330,1.1,0],
 ['Corvette C8','Sport',0xb43432,1530,495,312,1.06,0],['GT-R R35','Sport',0x747f8b,1750,565,315,1.03,0],
 ['720S','Supercar',0xe47832,1360,710,345,1.12,0],['488','Supercar',0xba302a,1470,660,330,1.1,0],
 ['R8','Supercar',0x83949b,1570,602,320,1.08,0],['M4','Sport',0x416a99,1720,503,290,1.02,0],
 ['AMG GT','Sport',0x59616c,1680,523,310,1.04,0],['Supra','Sport',0xc34638,1520,382,275,1.02,0],
 ['Viper','Muscle',0x335a8e,1540,645,330,1.0,2],['Mustang GT','Muscle',0x3978a3,1720,480,260,.94,2],
 ['Dark Horse','Muscle',0x444d56,1790,500,275,.99,2],['Hellcat','Muscle',0x83323b,2040,707,310,.89,2],
 ['Camaro ZL1','Muscle',0x9f3630,1760,650,315,1.0,2],['Corvette Z06','Sport',0xc4cbd0,1560,670,320,1.12,0],
 ...[['Bronco Big Bend',0x889761,235],['Bronco Outer Banks',0x557b9c,270],['Bronco Badlands',0xa77e48,275],['Bronco Wildtrak',0xc66b35,285],['Bronco Raptor',0x71838b,418]].map(([n,c,h],i)=>[n,'Off-road',c,2200+i*65,h,170+i*5,.76+i*.015,1])
] .map(([name,type,color,mass,hp,top,grip,shape],i)=>{
 let names={2:'Lamborghini Huracán',3:'Lamborghini Aventador',4:'Porsche 911 GT3 RS',5:'Porsche 911 Turbo S',6:'Corvette C8',7:'Nissan GT-R',8:'McLaren 720S',9:'Ferrari 488',10:'Audi R8',11:'BMW M4',12:'Mercedes-AMG GT',13:'Toyota Supra',14:'Dodge Viper',15:'Ford Mustang GT',16:'Ford Mustang Dark Horse',17:'Dodge Challenger Hellcat',18:'Chevrolet Camaro ZL1',19:'Corvette Z06'};
 let prices=[0,0,90000,125000,55000,55000,50000,25000,115000,100000,45000,30000,48000,18000,42000,22000,32000,35000,28000,65000,20000,23000,27000,30000,40000];
 if(i>=20){let t=i-20;mass=[2180,2220,2320,2370,2590][t];hp=[300,300,315,330,418][t];top=[175,175,180,185,190][t]}
 return {name:i>=20?'2026 Ford '+name:names[i]||name,type,color,mass,hp,top,grip,shape,trimLevel:i>=20?i-20:0,price:prices[i]};
});
