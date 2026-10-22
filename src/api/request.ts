import axios from "axios";

const service=axios.create({
    baseURL:import.meta.env.VITE_API_BASE||'/api',
    timeout:7000
})

service.interceptors.request.use(config=>{
    const token =localStorage.getItem('token')
    if(token){
        config.headers.Authorization=`Bearer ${token}`
    }
    return config
})

service.interceptors.response.use(res=>{
    return res.data
})

export default service
