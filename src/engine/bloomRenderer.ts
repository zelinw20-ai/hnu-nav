
import * as THREE from "three";


import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js"
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js"
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js"
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js"
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js"

export class BloomRenderer{
    BLOOM_LAYER:number=1;

    screen:THREE.Scene
    camera:THREE.PerspectiveCamera
    renderer:THREE.WebGLRenderer
    bloomComposer:EffectComposer
    finalComposer:EffectComposer
    originObj:THREE.Object3D|null=null
    bloomPass:UnrealBloomPass|null=null

    constructor(screen:THREE.Scene,camera:THREE.PerspectiveCamera,renderer:THREE.WebGLRenderer){
        this.screen=screen
        this.camera=camera
        this.renderer=renderer
        this.bloomComposer=new EffectComposer(this.renderer)
        this.bloomComposer.renderToScreen=false
        this.bloomComposer.addPass(new RenderPass(this.screen,this.camera))
        const size=this.renderer.getSize(new THREE.Vector2())
        this.bloomPass=new UnrealBloomPass(new THREE.Vector2(size.width,size.height),
        1.2,
        0.4,
        0.2)
        this.bloomComposer.addPass(this.bloomPass)
        this.finalComposer=new EffectComposer(this.renderer)
        this.finalComposer.renderToScreen=true
        this.finalComposer.addPass(new RenderPass(this.screen,this.camera))
        const blendShader = {
            uniforms: {
            baseTexture: { value: null },
            bloomTexture: { value: null },
            },
            vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`,
            fragmentShader: `
            uniform sampler2D baseTexture;
            uniform sampler2D bloomTexture;
            varying vec2 vUv;
            void main() {
                gl_FragColor = texture2D(baseTexture, vUv) + vec4(1.0) * texture2D(bloomTexture, vUv);
            }`,
        };
        const finalPass = new ShaderPass(blendShader as any, 'baseTexture');
        (finalPass.uniforms.bloomTexture as {value:THREE.Texture}).value = this.bloomComposer.renderTarget2.texture
        this.finalComposer.addPass(finalPass)
        
        this.finalComposer.addPass(new OutputPass())
    }

    render(){
        this.screen.background=new THREE.Color(0x000000)
        this.camera.layers.set(this.BLOOM_LAYER)
        this.bloomComposer.render()
        this.camera.layers.set(0)
        this.camera.layers.enable(this.BLOOM_LAYER)
        this.screen.background=new THREE.Color(0xdfe8f0)

        this.finalComposer.render()
    }

    selectObject3d(obj:THREE.Object3D|null){
        if(this.originObj){
            this.originObj.layers.disable(this.BLOOM_LAYER)
        }
        this.originObj=obj
        if(obj){
            obj.layers.enable(this.BLOOM_LAYER)
        }
    }

    dispose(){
        this.bloomComposer.dispose()
        this.finalComposer.dispose()
        if(this.bloomPass){
            this.bloomPass.dispose()
        }
        
    }
}