const sharp=require('sharp')
sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" rx="76" fill="#ffda25"/><path d="M47 140Q90 26 127 129T211 115M49 185Q90 71 127 174T211 160" fill="none" stroke="#101011" stroke-width="21" stroke-linecap="round" transform="translate(0 -20)"/></svg>')).png().toFile('icon.png')
