import React,{useEffect,useRef} from 'react'
export function Wave(){
 let ref=useRef(null)
 useEffect(()=>{
 let c=ref.current, g=c.getContext('2d')
 c.width=2160;c.height=720
 g.scale(2,2)
 let seed=13
 function rnd(){return (seed=seed*16807%2147483647)/2147483647}
 for(let k=0;k<2;k++){
 g.save()
 if(k){g.translate(1080,360);g.rotate(Math.PI)}
 let glow=g.createRadialGradient(102,186,10,102,186,412)
 glow.addColorStop(0,k?'#7b203955':'#a4421055');glow.addColorStop(1,'#29101900')
 g.fillStyle=glow;g.fillRect(0,0,1080,360)
 g.globalCompositeOperation='lighter'
 for(let i=0;i<1300;i++){
 let t=i/1300,j=rnd()*3
 let color=g.createLinearGradient(0,0,525,0)
 let a=(.013+.09*rnd()**3)*(.5+.5*Math.sin(12*t)**2)
 color.addColorStop(0,'rgba(255,60,12,'+a+')')
 color.addColorStop(.24,'rgba(255,169,22,'+a+')')
 color.addColorStop(.55,'rgba(255,75,15,'+a+')')
 color.addColorStop(.8,'rgba(242,24,90,'+a*.55+')')
 color.addColorStop(1,'rgba(150,28,44,0)')
 g.strokeStyle=color;g.lineWidth=.25+rnd()*1.25
 g.beginPath();g.moveTo(-20,75+250*t+j)
 g.bezierCurveTo(85,10+460*t,135+140*t,410-460*t,265+55*t,238-110*t+j)
 g.bezierCurveTo(317,310-120*t,436,355+100*t,540,248+58*t)
 g.stroke()
 }
 g.restore()
 }
 },[])
 return <canvas ref={ref}/>
}
