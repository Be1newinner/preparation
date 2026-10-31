#!/bin/bash

export NVM_DIR="$HOME/.nvm"

if [ -s "$NVM_DIR/nvm.sh" ]; then
    source "$NVM_DIR/nvm.sh"
fi

/home/axus7838/.nvm/versions/node/v24.19.0/bin/pnpm desktop
