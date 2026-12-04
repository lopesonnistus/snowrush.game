// Deterministic analytic downhill surface shared by rendering and simulation.
export function height(x,z){
  const grade=0.14+0.035*Math.sin(z*0.0017)+0.015*Math.sin(z*0.00043+1.2);
  const bank=.55*Math.sin(z*.006+Math.sin(z*.002)*1.4)*Math.sin(x*.11);
  const mogul=.16*Math.sin(z*.075+x*.17)*Math.sin(x*.19);
  const gully=-.42*Math.exp(-Math.pow((x-2.2*Math.sin(z*.004))/2.8,2));
  const kicker=.72*Math.exp(-Math.pow((z+180)/8,2))*Math.exp(-Math.pow(x/5,2));
  return grade*z+bank+mogul+gully+kicker;
}
export function normal(x,z){const e=.08,dx=(height(x+e,z)-height(x-e,z))/(2*e),dz=(height(x,z+e)-height(x,z-e))/(2*e),n=Math.hypot(dx,1,dz);return{x:-dx/n,y:1/n,z:-dz/n};}
export function slope(x,z){const e=.1,dz=(height(x,z+e)-height(x,z-e))/(2*e);return Math.max(0,Math.min(.7,Math.atan(dz)));}
export function surfaceAt(x,z){if(Math.sin(z*.013+x*.08)>.78)return'ICE';return Math.sin(z*.021+x*.12)<-.35?'POWDER':'PACKED';}
export function sampleGrid(x,z,cell=.25){const gx=Math.floor(x/cell),gz=Math.floor(z/cell),fx=x/cell-gx,fz=z/cell-gz,a=height(gx*cell,gz*cell),b=height((gx+1)*cell,gz*cell),c=height(gx*cell,(gz+1)*cell),d=height((gx+1)*cell,(gz+1)*cell);return a*(1-fx)*(1-fz)+b*fx*(1-fz)+c*(1-fx)*fz+d*fx*fz;}
