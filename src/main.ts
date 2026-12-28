import * as T from 'three/webgpu'
import { Flight } from './flight'
const renderer = new T.WebGPURenderer({antialias:true})
document.body.append(renderer.domElement)
await renderer.init()
const camera = new T.PerspectiveCamera(58,innerWidth/innerHeight,0.4,6000)
renderer.setSize(innerWidth,innerHeight)
const scene = new T.Scene()
scene.background = new T.Color('#8dd7ff')
scene.fog = new T.FogExp2('#fff0d9',0.00085)
const sunlight = new T.DirectionalLight(0xfff1cf,2.2)
sunlight.position.set(1,2,1)
scene.add(sunlight,new T.HemisphereLight(0xffffff,0x88cfff,1.6))
const model = new T.Group()
const add = (g:T.Group|T.Scene,w:number,h:number,d:number,x:number,y:number,z:number,color:number) => {
  const mesh = new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color}))
  mesh.position.set(x,y,z); g.add(mesh)
}
add(model,1.6,1.6,8,0,0,0,0xed2626)
add(model,12,0.45,2,0,0,-0.55,0xfa3131)
add(model,5,0.5,1,0,0,3,0xfc2222)
add(model,.4,2,1,0,.7,3,0xf32322)
scene.add(model)
add(scene,40000,1,40000,0,-.5,0,0x1481b2)
const blocks:{x:number,y?:number,z:number,h:number}[] = []
for(let i=-9;i<10;i++) for(let j=-11;j<=10;j++){
  const x = -820+85*i,z=6340+85*j,h=25+(Math.cos(i*j+i*3+j)+1)*80
  blocks.push({x,z,h})
  add(scene,50,h,50,x,h/2,z,0xf4bf7b)
}
function terrain(x:number,z:number,r:number) {
 return blocks.find(b=>Math.abs(b.x-x)<25+r && Math.abs(b.z-z)<25+r)?.h ?? 0
}
const keys=new Set<string>()
onkeydown=e=>keys.add(e.code)
onkeyup=e=>keys.delete(e.code)
onblur=()=>keys.clear()
let playing=false
document.querySelector('button')!.onclick=e=>{ (e.target as HTMLElement).hidden=true; playing=true }
const flight=new Flight()
const down=(a:string,b:string)=>Number(keys.has(a)||keys.has(b))
let now=performance.now()
renderer.setAnimationLoop(()=>{
  const t=performance.now(), dt=Math.min(0.08,(t-now)/1000)
  now=t
  if(playing) flight.step(dt,{turn:down('ArrowRight','KeyD')-down('ArrowLeft','KeyA'),climb:down('ArrowUp','KeyW')-down('ArrowDown','KeyS'),boost:!!down('ShiftLeft','ShiftRight')},terrain)
  const {x,y,z,yaw,pitch,roll,cameraYaw,cameraPitch,boost}=flight
  model.position.set(x,y,z)
  model.rotation.set(pitch,-yaw,roll,'YXZ')
  camera.position.set(0,6.8,27).applyEuler(new T.Euler(cameraPitch*.84,-cameraYaw,0,'YXZ')).add(model.position)
  camera.rotation.set(cameraPitch*.84-.105,-cameraYaw,roll*.1,'YXZ')
  camera.fov = 58+boost*13
  camera.updateProjectionMatrix()
  renderer.render(scene,camera)
  document.title=JSON.stringify({x,y,z,roll,pitch,boost,yaw,speed:flight.speed})
})
