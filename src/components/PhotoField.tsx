import React, { useRef } from 'react';
import { Box, Button, IconButton, Typography } from '@mui/material';
import AddAPhotoOutlined from '@mui/icons-material/AddAPhotoOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import { tokens } from '../theme';

/** Reads a photo, shrinks it to a sensible size and keeps it as a data URL. */
export function PhotoField({ value, onChange, hint }: { value?: string | null; onChange: (value: string | null) => void; hint?: string }) {
  const inputRef = useRef<HTMLInputElement>(null);

  const pick = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 420;
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        onChange(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <Box>
      <Typography sx={{ fontSize: 15, fontWeight: 500, mb: 0.75 }}>Photo</Typography>
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
      {value ? (
        <Box sx={{ position: 'relative', width: 120, height: 120, border: `1px solid ${tokens.border}`, borderRadius: 1, overflow: 'hidden' }}>
          <Box component="img" src={value} alt="Item photo" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          <IconButton size="small" onClick={() => onChange(null)} aria-label="Remove photo" sx={{ position: 'absolute', top: 4, right: 4, backgroundColor: 'rgba(255,255,255,0.92)', '&:hover': { backgroundColor: '#fff' } }}>
            <CloseOutlined fontSize="small" />
          </IconButton>
        </Box>
      ) : (
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
          <Button variant="outlined" size="small" startIcon={<AddAPhotoOutlined />} onClick={() => inputRef.current?.click()} sx={{ minHeight: 40 }}>
            Add photo
          </Button>
          <Typography sx={{ fontSize: 14, color: tokens.muted }}>{hint ?? 'Optional. Helps staff find the right packet.'}</Typography>
        </Box>
      )}
    </Box>
  );
}
