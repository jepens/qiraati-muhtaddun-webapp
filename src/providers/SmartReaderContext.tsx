import React, { useState } from 'react';
import { SmartReaderContext } from './SmartReaderContextDefinition';

export const SmartReaderProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [isSmartMode, setIsSmartMode] = useState(false);

    return (
        <SmartReaderContext.Provider value={{ isSmartMode, setIsSmartMode }}>
            {children}
        </SmartReaderContext.Provider>
    );
};
