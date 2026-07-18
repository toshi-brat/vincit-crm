import re
import sys
import json
import pandas as pd

def parse_markdown_file(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        text = f.read()

    start_idx = text.find('SNo Rank Allotted')
    if start_idx != -1:
        text = text[start_idx:]
        
    text = re.sub(r'# Page \d+', '', text)
    text = text.replace('\n', ' ')
    text = re.sub(r'\s+', ' ', text)

    pattern = re.compile(
        r'(?P<sno>\d+)\s+'
        r'(?P<rank>\d+)\s+'
        r'(?P<quota>Open Seat Quota|All India|Delhi University Quota|Internal -Puducherry UT Domicile|Muslim Minority Quota|Muslim OBC Quota|Muslim Women Quota|Muslim ST Quota|Muslim Quota|Non-Resident Indian|Jamia Internal Quota|Aligarh Muslim University \(AMU\) Quota|Employees State Insurance Scheme\(ESI\)|Deemed/Paid Seats Quota|B\.Sc Nursing Delhi NCR|IP University Quota|Jain Minority Quota)\s+'
        r'(?P<institute>.*?)\s+'
        r'(?P<course>MBBS|BDS|B\.Sc Nursing)\s+'
        r'(?P<allotted_cat>.*?)\s+'
        r'(?P<candidate_cat>General|OBC|SC|ST|EWS|General PwD|OBC PwD|SC PwD|ST PwD|EWS PwD|NRI|BC PwD|EW PwD|GN PwD)\s+'
        r'(?P<remarks>Allotted|Not Allotted|Did not opt for Upgradation|Seat Surrendered)'
    )
    
    parsed_records = []
    
    for match in pattern.finditer(text):
        if match.group('remarks').strip() != 'Allotted':
            continue # We only care about actually allotted seats to find the closing rank
            
        institute = match.group('institute').strip()
        state_match = re.search(r',\s*([A-Za-z\s\(\)]+),\s*\d{6}$', institute)
        state = state_match.group(1).strip() if state_match else None
        
        parsed_records.append({
            'rank': int(match.group('rank')),
            'quota': match.group('quota').strip(),
            'institute': institute,
            'state': state,
            'course': match.group('course').strip(),
            'allotted_category': match.group('allotted_cat').strip(),
        })
        
    df = pd.DataFrame(parsed_records)
    
    # Map allotted_category to canonical categories: General, OBC, SC, ST, EWS, PwD
    def map_category(cat):
        cat = cat.upper()
        if 'PWD' in cat: return 'PwD'
        if 'OBC' in cat or 'BC' in cat: return 'OBC'
        if 'SC' in cat: return 'SC'
        if 'ST' in cat: return 'ST'
        if 'EWS' in cat or 'EW' in cat: return 'EWS'
        if 'OPEN' in cat or 'GN' in cat or 'GENERAL' in cat: return 'General'
        return cat # fallback
        
    df['category'] = df['allotted_category'].apply(map_category)
    
    # Map Quota to college_type and canonical quota
    def map_quota(row):
        q = row['quota']
        inst = row['institute'].upper()
        if q == 'Open Seat Quota':
            # AIIMS, JIPMER, AMU, BHU are central govt
            if 'AIIMS' in inst or 'JIPMER' in inst or 'AMU' in inst or 'BHU' in inst:
                return 'central_govt', 'AIQ'
            return 'central_govt', 'AIQ'
        if q == 'All India':
            return 'state_govt', 'AIQ'
        if 'Deemed' in q:
            return 'deemed', 'management'
        if 'Non-Resident' in q or 'NRI' in q:
            return 'deemed', 'nri'
        return 'state_govt', 'state' # rough fallback
        
    df[['college_type', 'canonical_quota']] = df.apply(map_quota, axis=1, result_type='expand')
    
    # Group by institute, college_type, quota, category and get max rank (closing rank)
    cutoffs = df.groupby(['institute', 'college_type', 'canonical_quota', 'category', 'state', 'course'])['rank'].max().reset_index()
    cutoffs.rename(columns={'rank': 'closing_rank'}, inplace=True)
    
    print(f"Generated {len(cutoffs)} cutoff rows.")
    print(cutoffs.head())
    
    # Let's save it to csv just to see
    cutoffs.to_csv('backend/scripts/seats_cleaned.csv', index=False)

if __name__ == "__main__":
    parse_markdown_file(sys.argv[1])
