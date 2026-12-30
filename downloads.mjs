// Pure helpers for the yt-dlp sidecar used by CloudFlow downloads.
export const YTDLP_URL='https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe'
export const PROGRESS_TEMPLATE='download:CFP %(progress._percent_str)s|%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.total_bytes_estimate)s|%(progress.speed)s|%(progress.eta)s'

const NUMBER=/^-?\d+(?:\.\d+)?$/

export function parseNumber(value){
 if(value==null)return null
 const raw=String(value).trim().replace(/%$/,'')
 if(!NUMBER.test(raw))return null
 const n=Number(raw)
 return Number.isFinite(n)?n:null
}

export function parseOutputLine(line){
 if(typeof line!=='string')return null
 const s=line.replace(/\r$/,'').trim()
 if(!s)return null
 if(s.startsWith('CFP ')){
  const parts=s.slice(4).split('|')
  const percent=parseNumber(parts[0])
  const total=parseNumber(parts[2])??parseNumber(parts[3])
  return {
   type:'progress',
   percent:percent==null?null:Math.max(0,Math.min(100,percent)),
   downloaded:parseNumber(parts[1]),
   total,
   speed:parseNumber(parts[4]),
   eta:parseNumber(parts[5])
  }
 }
 if(s.startsWith('CF_FILE ')){
  const file=s.slice(8).trim()
  return file?{type:'file',file}:null
 }
 return null
}

export function buildArgs({url,folder,temp,cookiesFile,oauth,ffmpeg}){
 const args=[
  '--encoding','utf-8','--no-overwrites','--no-playlist','--newline','--no-colors',
  '--progress','--progress-template',PROGRESS_TEMPLATE,
  '--print','after_move:CF_FILE %(filepath)s',
  '-f','bestaudio/best',
  '--no-mtime','--trim-filenames','140',
  '-o','%(uploader)s - %(title)s.%(ext)s',
  '-P',folder
 ]
 if(temp)args.push('-P','temp:'+temp)
 if(ffmpeg)args.push('--ffmpeg-location',ffmpeg)
 if(cookiesFile)args.push('--cookies',cookiesFile)
 if(oauth)args.push('--username','oauth','--password',oauth)
 args.push('--',url)
 return args
}

export function cookiesToNetscape(cookies){
 const lines=['# Netscape HTTP Cookie File']
 for(const c of cookies||[]){
  if(!c||typeof c.name!=='string'||typeof c.domain!=='string')continue
  if(!/(^|\.)(soundcloud\.com|sndcdn\.com)$/i.test(c.domain))continue
  const value=String(c.value??'').replace(/[\r\n]/g,'')
  if(/[\t]/.test(c.name)||/[\t]/.test(value))continue
  const include=c.domain.startsWith('.')
  const path=typeof c.path==='string'&&c.path.startsWith('/')?c.path:'/'
  const expires=c.session||!Number.isFinite(c.expirationDate)?0:Math.max(0,Math.floor(c.expirationDate))
  lines.push([c.domain,include?'TRUE':'FALSE',path,c.secure?'TRUE':'FALSE',expires,c.name,value].join('\t'))
 }
 return lines.join('\n')+'\n'
}

export function hasLogin(cookies){
 return (cookies||[]).some(c=>c&&c.name==='oauth_token'&&typeof c.domain==='string'&&/(^|\.)soundcloud\.com$/i.test(c.domain)&&String(c.value||'').length>0)
}

function errorText(stderr){
 const lines=String(stderr||'').replace(/\x1b\[[0-9;]*m/g,'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean)
 const errors=lines.filter(l=>/^ERROR:/i.test(l))
 return (errors.length?errors.at(-1):lines.at(-1)||'').replace(/^ERROR:\s*/i,'')
}

export function parseFailure(stderr,code=1,cancelled=false){
 if(cancelled)return 'Скачивание отменено'
 const raw=String(stderr||'')
 const detail=errorText(raw)
 if(/DRM|ctr-encrypted|cbc-encrypted|encrypted-hls/i.test(raw)||/DRM/i.test(detail))return 'Трек защищён DRM — скачивание недоступно'
 if(/available for registered users|login required|Sign in|only available to registered users|Go\+|premium/i.test(raw))return 'Трек доступен только после входа в SoundCloud (Go+ или подписка)'
 if(/available in your country|geo.?restrict|blocked it in your country/i.test(raw))return 'Трек недоступен в твоём регионе'
 if(/Unsupported URL/i.test(raw))return 'Ссылка не поддерживается'
 if(/Requested format is not available/i.test(raw))return 'Не удалось выбрать аудиоформат трека'
 if(/ffmpeg.*not found|ffmpeg is not installed|ffmpeg not found/i.test(raw))return 'Не удалось обработать аудио: нужен ffmpeg'
 if(/HTTP Error 429|Too Many Requests/i.test(raw))return 'SoundCloud временно ограничил запросы. Повтори позже.'
 if(/HTTP Error 404|Video unavailable|This track is not available|not found|does not exist/i.test(raw))return 'Трек недоступен или удалён'
 if(/Unable to download|urlopen error|timed out|Temporary failure|getaddrinfo|Connection (?:refused|reset)|Network is unreachable|Remote end closed/i.test(raw))return 'Нет связи с SoundCloud. Проверь подключение или прокси.'
 if(detail)return detail.slice(0,180)
 return 'yt-dlp завершился с кодом '+code
}
