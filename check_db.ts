import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://pjrseimekkmnjztnjqjb.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBqcnNlaW1la2ttbmp6dG5qcWpiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzA4MjYzNDQsImV4cCI6MjA4NjQwMjM0NH0.RXJAxjAxCdFaEOKNWRiRiFwh1EVvh7LAOtcijrnfPXE';
const supabase = createClient(supabaseUrl, supabaseKey);

async function checkTables() {
    const { data, error } = await supabase.from('profiles').select('count').limit(1);

    if (error) {
        if (error.code === '42P01') { // undefined_table
            console.log('Table "profiles" does NOT exist.');
        } else {
            console.log('Error checking table:', error.message, error.code);
        }
    } else {
        console.log('Table "profiles" exists.');
    }
}

checkTables();
