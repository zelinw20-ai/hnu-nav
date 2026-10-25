import {readFileSync,writeFileSync,existsSync} from 'fs'
import { gzipSync } from 'zlib'
import { resolve } from 'path'
const target=process.argv[2]

if(!target){
    console.log('请输入要压缩的文件路径')
    process.exit(1)
}

const src=resolve(target)
const raw=readFileSync(src)
const gz=gzipSync(raw,{level:9})
writeFileSync(src+'.gz',gz)

const mb = (n) => (n / 1024 / 1024).toFixed(2)
const saved = ((1 - gz.length / raw.length) * 100).toFixed(1)
console.log(`${src}`)
console.log(`原始 ${mb(raw.length)}MB -> 压缩后 ${mb(gz.length)}MB，节省 ${saved}%`)