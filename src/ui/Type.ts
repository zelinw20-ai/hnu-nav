export type MessageRole='user'|'assistant'

export type chatMessage={
    id:string,
    role:MessageRole,
    content:string
    status?:'thinking'
}