import React, { Component } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import HomePage from '../components/pages/homepage'
import Login from '../components/pages/login'
 
class App extends Component{
  componentDidMount() {
    this.timer = setTimeout(() => {
      fetch('http://localhost:8080/')
      .then((res) => {
        if (!res.ok) {
          throw new Error('Request failed with status ' + res.status)
        }
        return res.json()
      })
      .then((res) => console.log({res}))
      .catch((error) => console.error('Could not reach the server:', error))
    }, 5000)
  }

  componentWillUnmount() {
    clearTimeout(this.timer)
  }

  render(){
   return(
     <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<HomePage />} />
        </Routes>
     </BrowserRouter>
   );
  }
}

export default App;
