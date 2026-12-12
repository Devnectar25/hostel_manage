import { Download, FileSpreadsheet, FileText } from 'lucide-react';
import { download } from '../lib/api.js';
import { Button, Menu, MenuItem } from './ui.jsx';

const FORMATS = [['xlsx', 'Excel', FileSpreadsheet], ['pdf', 'PDF', FileText], ['csv', 'CSV', FileText]];
/** Export button for a table. `path(format)` returns the API path of the file. */
export const ExportMenu = ({ path, kind = 'primary' }) => (
  <Menu label="Export" button={(p) => <Button kind={kind} icon={Download} {...p}>Export</Button>}>
    {FORMATS.map(([k, l, Icon]) => <MenuItem key={k} icon={Icon} onClick={() => download(path(k))}>{l}</MenuItem>)}
  </Menu>
);
