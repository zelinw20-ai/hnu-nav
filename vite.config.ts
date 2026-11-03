import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import {visualizer} from 'rollup-plugin-visualizer'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import { writeFileSync, existsSync,readdirSync } from 'fs'
import { createGzip } from 'zlib'
import { pipeline } from 'stream/promises'
import { createReadStream, createWriteStream } from 'fs'
import path from 'path'

const compressPublicFiles=()=>{
  return {
    name:'compress-public-files',
    async closeBundle(){
      const publicDir=path.resolve(__dirname,'dist/data')
      const cellDir=path.join(publicDir,'cells')
      const targetFiles=readdirSync(cellDir)
      for(const file of targetFiles){
        const srcPath=path.join(cellDir,file)
        const gzPath=srcPath+'.gz'
        if (!existsSync(srcPath)) {
          console.warn(`[compress] 文件不存在：${srcPath}`)
          continue
        }
        await pipeline(
          createReadStream(srcPath),
          createGzip({level:9}),
          createWriteStream(gzPath)
        )
        console.log(`[compress] 压缩完成：${srcPath} -> ${gzPath}`)
      }
    }
  }
}


// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    visualizer({
      filename:'stats.html',
      gzipSize:true,
      open:true
    }),
    AutoImport({ resolvers: [ElementPlusResolver()] }),
    Components({ resolvers: [ElementPlusResolver()] }),
    compressPublicFiles(),  
    //vueDevTools(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server:{
    proxy:{
      '/api':{
        target:'http://localhost:3000',
        changeOrigin:true
      }
    },
  },
  build: {
  rollupOptions: {
    output: {
      manualChunks(id) {
        if (id.includes('node_modules/three')) return 'three'
        if (id.includes('node_modules/element-plus') ||
            id.includes('node_modules/@element-plus')) return 'element-plus'
      },
    },
  },
},
})

