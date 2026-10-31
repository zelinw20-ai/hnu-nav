import request from './request.ts'
import type { chatMessage } from '@/ui/Type.ts'
import type { aiResponse } from '@/api/apiType.ts'

export function chat(messages:chatMessage[]):Promise<aiResponse>{
    return request.post(`/llm/chat`,messages)
}
