<template>
    <div class="chat-view">
        <div class="chat-header">
             <div class="chat-messages-list" ref="msgWrapper">
                <div v-for="message in messages" :key="message.id" :class="['message-bubble',message.role]">
                    <div :class="['message-text',message.role==='user'?'user':'assistant']">
                        <div v-if="isThinking&&message.role=='assistant'&&message.status==='thinking'">
                            <el-icon><Loading /></el-icon>
                        </div>
                        <span>{{message.content}}</span>
                    </div>
                </div>
             </div>
        </div>
        <div class="chat-input">
            <el-input v-model="inputText"
             placeholder="请输入"
             class="message-input"
             @keyup.enter="sendMessage"></el-input>
             <div class="message-button">
                <div class="search-icon">
                    <el-icon><Search /></el-icon>
                </div>
             </div>
        </div>
    </div>
</template>
<script setup lang="ts">
import { ref } from 'vue'
import { Search,Loading } from '@element-plus/icons-vue'
import type { chatMessage,callBack } from './Type'
import { nextTick } from 'vue'

const emit=defineEmits(['showBuilding','showPath'])


const inputText=ref('')
const messages=ref<chatMessage[]>([])
const result=ref('')
let isThinking=ref(false)
const msgWrapper=ref<HTMLDivElement>()

const callback:callBack={
     onDelta:(content)=>{
            
            const aiMessage=messages.value[messages.value.length-1]
            if(aiMessage?.content==='思考中...'){
                aiMessage.content=''
            }
            if(!aiMessage){
                return
            }
            aiMessage.status=undefined
            aiMessage.content+=content
            scrollToBottom()
        },
        onStructured:(structured)=>{
            if(!structured){
                return
            }
            switch(structured.type){
                case 'building':
                    emit('showBuilding',structured.building)
                    break
                case 'route':
                    emit('showPath',structured.route)
                    break
            }
        },
        onError:(err)=>{
            isThinking.value=false
            messages.value.push({
                id:Date.now().toString(),
                role:'assistant',
                content:err.message,
            })
            scrollToBottom()
            console.log(err)
        },
        onDone:()=>{
            isThinking.value=false
        }
}
function scrollToBottom(){
    nextTick(()=>{
        if(msgWrapper.value){
            msgWrapper.value.scrollTop = msgWrapper.value.scrollHeight
        }
    })
}

async function sendMessage(){
    if(!inputText.value){
        return
    }
    
    messages.value.push({
        id:Date.now().toString(),
        role:'user',
        content:inputText.value
    })
    scrollToBottom()
    inputText.value=''
    isThinking.value=true
    messages.value.push({
        id:Date.now().toString(),
        role:'assistant',
        content:'思考中...',
        status:'thinking'
    })
    scrollToBottom()
    const sendMessages=messages.value.filter(message=>message.status!=='thinking')
    streamChat(sendMessages,callback)
        scrollToBottom()
    }

    async function streamChat(sendMessages:chatMessage[],callback:callBack){
        let buffer=''
       try{
         const res=await fetch(`${import.meta.env.VITE_API_URL||'/api'}/llm/chatstream`,{
            method:'POST',
            headers:{
                'Content-Type':'application/json',
                'Accept':'text/event-stream'
            },
            body:JSON.stringify(sendMessages)
            
        })
        if(!res.ok){
            throw new Error('请求失败')
        }
        const reader=res.body?.getReader()
        const decoder=new TextDecoder('utf-8')
        while(true){
            if(!reader){
                break
            }
            const {value,done} =await  reader.read()
            if(done){
                callback.onDone()
                break
            }
            buffer+=decoder.decode(value,{stream:true})
            let sep
            while((sep=buffer.indexOf('\n\n'))!==-1){
                const chunk=buffer.slice(0,sep)
                buffer=buffer.slice(sep+2)
                if(!chunk.startsWith('data:')){
                    continue
                }
                if(chunk.slice(5).trim()==='[DONE]'){
                    callback.onDone()
                    continue
                }
                const frame=JSON.parse(chunk.slice(5).trim())
                switch(frame.type){
                    case 'delta':
                        callback.onDelta(frame.content)
                        break
                    case 'building':
                        callback.onStructured({type:'building',building:frame.building})
                        break
                    case 'route':
                        callback.onStructured({type:'route',route:frame.route})
                        break
                    case 'none':
                        callback.onStructured({type:'none'})
                        break
                    case 'error':
                        callback.onError(new Error(frame.error))
                        break
                }
                

            }
        }
       }catch(err){
        console.log(err)
        callback.onError(err)
       }
       
    }

</script>
<style scoped>
.chat-view{
    /* 玻璃 token，与 BuildingDetailDialog / SearchBar 同源 */
    --accent: #3b6fb6;
    --accent-deep: #2f5a94;
    --ink: #16242f;
    --ink-soft: #33485c;
    --glass: rgba(255, 255, 255, 0.35);
    --glass-strong: rgba(255, 255, 255, 0.72);
    --edge: rgba(255, 255, 255, 0.6);

    width: 400px;
    height: 540px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: var(--glass);
    backdrop-filter: blur(24px) saturate(180%);
    -webkit-backdrop-filter: blur(24px) saturate(180%);
    border: 1px solid var(--edge);
    border-radius: 20px;
    box-shadow: 0 12px 48px rgba(20, 40, 60, 0.2);
}

/* 消息区撑满剩余高度，滚动在列表内 */
.chat-header{
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    padding: 0;
    background: transparent;
}
.chat-messages-list{
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 20px 18px 8px;
}

/* 细玻璃滚动条 */
.chat-messages-list::-webkit-scrollbar{
    width: 6px;
}
.chat-messages-list::-webkit-scrollbar-track{
    background: transparent;
}
.chat-messages-list::-webkit-scrollbar-thumb{
    background: rgba(59, 111, 182, 0.28);
    border-radius: 4px;
}
.chat-messages-list::-webkit-scrollbar-thumb:hover{
    background: rgba(59, 111, 182, 0.5);
}

/* 输入区 */
.chat-input{
    flex-shrink: 0;
    position: relative;
    padding: 12px 16px 14px;
}
.message-input:deep(.el-input__wrapper){
    background: rgba(255, 255, 255, 0.6);
    border: 1px solid var(--edge);
    border-radius: 999px;
    box-shadow: none;
    padding: 4px 54px 4px 20px;
    transition: background 0.2s ease, border-color 0.2s ease;
}
.message-input:deep(.el-input__wrapper.is-focus){
    background: rgba(255, 255, 255, 0.85);
    border-color: var(--accent);
}
.message-input:deep(.el-input__inner){
    font-size: 15px;
    letter-spacing: 0.3px;
    color: var(--ink);
}
.message-input:deep(.el-input__inner::placeholder){
    color: rgba(51, 72, 92, 0.55);
}

/* 发送按钮：蓝 accent 圆钮 */
.message-button{
    position: absolute;
    right: 26px;
    top: 50%;
    margin-top: -19px;
    width: 38px;
    height: 38px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    background: var(--accent);
    color: #fff;
    z-index: 2;
    box-shadow: 0 4px 14px rgba(59, 111, 182, 0.4);
    cursor: pointer;
    transition: transform 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
}
.message-button:hover{
    background: var(--accent-deep);
    transform: translateY(-1px);
    box-shadow: 0 6px 18px rgba(59, 111, 182, 0.5);
}
.message-button:active{
    transform: translateY(0) scale(0.94);
}
.search-icon{
    display: flex;
    align-items: center;
    justify-content: center;
    color: #fff;
}

/* 气泡：用户=蓝，AI=玻璃白 */
.message-bubble{
    display: flex;
    margin: 10px 0;
}
.message-text{
    max-width: 78%;
    padding: 10px 14px;
    font-size: 14px;
    line-height: 1.6;
    word-break: break-word;
    white-space: pre-wrap;
}
.message-text.user{
    margin-left: auto;
    background: var(--accent);
    color: #fff;
    border-radius: 16px 16px 4px 16px;
    box-shadow: 0 4px 14px rgba(59, 111, 182, 0.32);
}
.message-text.assistant{
    margin-right: auto;
    background: var(--glass-strong);
    color: var(--ink);
    border: 1px solid var(--edge);
    border-radius: 16px 16px 16px 4px;
    box-shadow: 0 4px 14px rgba(20, 40, 60, 0.12);
}
</style>
