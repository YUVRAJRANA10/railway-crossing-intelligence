import { useEffect, useState } from 'react'
import { getCrossingStatus } from './services/crossingApi.js'
import './App.css'

function App() {
    const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
   
  useEffect(() => {
    const fetchData = async () => {
        try {
            const response = await getCrossingStatus();
            setData(response.data);
        } catch (error) {
            setError(error.message);
        }
        finally{
          setLoading(false);
        }
    }
    fetchData();
  }, [])
    if (loading) {
    return <h1>Loading crossing status...</h1>;
  }

  if (error) {
    return <h1>Error: {error}</h1>;
  }
  
  return (
       <div>
      <h1>Lalru Railway Crossing</h1>

      <pre>
        {JSON.stringify(data, null, 2)}
      </pre>
    </div> 
  );
}

export default App
