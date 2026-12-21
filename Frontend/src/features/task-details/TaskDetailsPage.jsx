import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { fetchTask, downloadFile } from './api'
import TaskDetails from './TaskDetails'
import TaskActions from './TaskActions'

function LoadedTask({task}) {
  const [downloading, setDownloading] = useState(null)
  const [downloadError, setError] = useState('')
  const active = useRef(null)
  useEffect(() => () => active.current?.abort(), [])
  async function save(file) {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setDownloading(file.id)
    setError('')
    try {
      await downloadFile(file, controller.signal)
    } catch (error) {
      if (!controller.signal.aborted) setError(error.message)
    } finally {
      active.current = null
      setDownloading(null)
    }
  }
  return <TaskDetails task={task} downloading={downloading} downloadError={downloadError} onDownload={save}>
    <TaskActions task={task} />
  </TaskDetails>
}

export default function TaskDetailsPage() {
  const { taskId } = useParams()
  const valid = /^[1-9]\d*$/.test(taskId) && Number.isSafeInteger(Number(taskId))
  const query = useQuery({
    queryKey: ['task-details', taskId], enabled: valid, retry: false, gcTime: 0,
    queryFn: ({signal}) => fetchTask(taskId, signal)
  })
  if (valid && query.isSuccess && query.data) return <LoadedTask key={taskId} task={query.data}/>
  return <main className="td"><div className="td-wrap">
    <Link to="/dashboard" className="td-back">← Dashboard</Link>
    <h1>Task details</h1>
    {!valid ? <p role="alert">Invalid task ID.</p>
      : query.isPending ? <p role="status">Loading task details…</p>
      : query.isError ? <div role="alert">{query.error.message}
        <button onClick={() => query.refetch()}>Try again</button></div>
      : <p>No task details available.</p>}
  </div></main>
}
