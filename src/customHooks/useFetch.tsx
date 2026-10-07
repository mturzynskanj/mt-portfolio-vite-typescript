import { useState, useEffect } from "react";
import axios, { AxiosResponse } from "axios";

export const useFetch = (url: string) => {
    const [data, setData] = useState<AxiosResponse<unknown> | null>(null)
    const [isLoading] = useState(false)

    useEffect(()=> {
        const fetchData = async (url: string) => {
            const data = await axios.get(url)
            setData(data)
        }

        fetchData(url)
    })

    return {isLoading, data}
};
