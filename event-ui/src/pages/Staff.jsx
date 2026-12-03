// import { useEffect, useState } from 'react';
// import { Alert, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
// import { checkInTicket, listEvents } from '../api/api.js';

// export default function Staff() {
//   const [events, setEvents] = useState([]);
//   const [eventId, setEventId] = useState('');
//   const [code, setCode] = useState('');
//   const [busy, setBusy] = useState(false);
//   const [result, setResult] = useState(null);

//   useEffect(() => {
//     listEvents({ sort: 'date', limit: 100 })
//       .then(({ events }) => {
//         setEvents(events);
//         if (events.length === 1) setEventId(events[0].id);
//       })
//       .catch((error) => setResult({ severity: 'error', message: error.message }));
//   }, []);

//   async function submit(event) {
//     event.preventDefault();
//     setBusy(true);
//     setResult(null);
//     try {
//       const checkedIn = await checkInTicket({ code, eventId });
//       setResult({ severity: 'success', message: `Ticket ${checkedIn.reference} checked in at ${checkedIn.checkedInAt}.` });
//       setCode('');
//     } catch (error) {
//       const checkedInAt = error.details?.checkedInAt;
//       setResult({
//         severity: 'error',
//         message: checkedInAt ? `${error.message} First checked in at ${checkedInAt}.` : error.message,
//       });
//     } finally {
//       setBusy(false);
//     }
//   }

//   return (
//     <Stack spacing={2}>
//       <Typography variant="h4" component="h1">
//         Check-in
//       </Typography>
//       <Typography>Enter the event ID, then paste or scan a ticket QR code into the ticket code field.</Typography>
//       <Stack component="form" spacing={2} onSubmit={submit} sx={{ maxWidth: 560 }}>
//         <TextField select label="Event" value={eventId} required
//           onChange={(event) => setEventId(event.target.value)}>
//           {events.map((e) => (
//           <MenuItem key={e.id} value={e.id}>{e.title} · {e.city}</MenuItem>
//           ))}
//         </TextField>
//         <TextField
//           label="Ticket code"
//           value={code}
//           onChange={(event) => setCode(event.target.value)}
//           autoFocus
//           required
//         />
//         <Button type="submit" variant="contained" disabled={busy}>
//           {busy ? 'Checking ticket…' : 'Check in'}
//         </Button>
//       </Stack>
//       {result && <Alert severity={result.severity}>{result.message}</Alert>}
//     </Stack>
//   );
// }


import { useEffect, useRef, useState } from 'react';
import { Alert, Button, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { Scanner } from '@yudiel/react-qr-scanner';
import { checkInTicket, listEvents } from '../api/api.js';

export default function Staff() {
  const [events, setEvents] = useState([]);
  const [eventId, setEventId] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const lastScan = useRef({ value: '', at: 0 });
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    listEvents({ sort: 'date', limit: 100 })
      .then(({ events }) => {
        setEvents(events);
        if (events.length === 1) setEventId(events[0].id);
      })
      .catch((error) => setResult({ severity: 'error', message: error.message }));
  }, []);

  async function checkIn(rawCode) {
    setBusy(true);
    setResult(null);
    try {
      const checkedIn = await checkInTicket({ code: rawCode.trim(), eventId });
      setResult({ severity: 'success', message: `Ticket ${checkedIn.reference} checked in at ${checkedIn.checkedInAt}.` });
      setCode('');
    } catch (error) {
      const checkedInAt = error.details?.checkedInAt;
      setResult({
        severity: 'error',
        message: checkedInAt ? `${error.message} First checked in at ${checkedInAt}.` : error.message,
      });
    } finally {
      setBusy(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    checkIn(code);
  }

  function handleScan(detected) {
  const value = detected?.[0]?.rawValue;
  if (!value || busy || !eventId) return;
  setPaused(true); // stop reading until staff tap "Scan next"
  // the camera reads the same QR many times a second, so ignore repeats
  const now = Date.now();
  if (value === lastScan.current.value && now - lastScan.current.at < 3000) return;
  lastScan.current = { value, at: now };
  setCode(value);
  navigator.vibrate?.(100); // brief buzz on Android; iPhones ignore it
  checkIn(value);
}

  return (
    <Stack spacing={2}>
      <Typography variant="h4" component="h1">
        Check-in
      </Typography>
      <Typography>Choose the event, then scan a ticket QR code with the camera.</Typography>

      <Stack component="form" spacing={2} onSubmit={submit} sx={{ maxWidth: 560 }}>
        <TextField
          select
          label="Event"
          value={eventId}
          onChange={(event) => setEventId(event.target.value)}
          required
          SelectProps={{
    MenuProps: {
      PaperProps: {
        sx: { backgroundColor: '#fff', color: '#000', maxHeight: 320 },
      },
    },
  }}
        >
          {events.map((e) => (
            <MenuItem key={e.id} value={e.id}>
              {e.title} · {e.city}
            </MenuItem>
          ))}
        </TextField>

        <Button
          variant="contained"
          disabled={!eventId}
          onClick={() => setScanning((s) => !s)}
        >
          {scanning ? 'Stop camera' : 'Scan with camera'}
        </Button>

        {/* {scanning && (
          <div style={{ maxWidth: 360 }}>
            <Scanner onScan={handleScan} />
          </div>
        )} */}

        {scanning && (
  <div style={{ maxWidth: 360 }}>
    <Scanner onScan={handleScan} paused={paused} audio={false} />
  </div>
)}

        {/* Manual fallback if the camera can't read a code */}
        <TextField
          label="Ticket code (manual entry)"
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
        {/* {<Button type="submit" variant="outlined" disabled={busy || !eventId || !code}>
          {busy ? 'Checking ticket…' : 'Check in'}
        </Button> */}

        {paused && (
  <Button variant="contained" onClick={() => { setPaused(false); setResult(null); setCode(''); }}>
    Scan next ticket
  </Button>
)}
      </Stack> 
      

      {result && <Alert severity={result.severity}>{result.message}</Alert>}
    </Stack>
  );
}