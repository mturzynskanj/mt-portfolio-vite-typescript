import {useState, useEffect} from 'react'
import {getAuth, User} from 'firebase/auth'
import { useNavigate } from 'react-router-dom'


function ProjectEntry() {
    const [user, setUser] = useState<User | null>(null)
    const auth = getAuth()
    const navigate = useNavigate()


    useEffect(() => {
        setUser(auth.currentUser)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[])

    const onLogout = () => {
        auth.signOut()
        navigate('/')
    }

    return(
        <section className="page">
           {user ? <h1>{user.displayName}</h1> : 'Not Logged IN'}
           <button type='button' onClick={onLogout}>Log Out</button>
        </section>
    )
}


export default ProjectEntry