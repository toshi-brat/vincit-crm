"""Generate a sample leads Excel file for testing the importer.

Run:  python scripts/make_sample_leads.py
Output: sample_leads.xlsx in the repo root.
"""
import pandas as pd

rows = [
    {"Full Name": "Priya Sharma", "Work Email": "priya@acme.in", "Mobile": "9810012345", "Company": "Acme Corp", "Channel": "Meta Ads", "Notes": "Downloaded brochure"},
    {"Full Name": "Rahul Verma", "Work Email": "rahul@beta.io", "Mobile": "9820098765", "Company": "Beta Labs", "Channel": "LinkedIn", "Notes": "Asked for demo"},
    {"Full Name": "Anita Desai", "Work Email": "anita@gamma.co", "Mobile": "9876512340", "Company": "Gamma", "Channel": "Meta Ads", "Notes": ""},
    {"Full Name": "Vikram Rao", "Work Email": "vikram@delta.com", "Mobile": "9911002233", "Company": "Delta", "Channel": "LinkedIn", "Notes": "Hot lead"},
    {"Full Name": "Sara Khan", "Work Email": "sara@epsilon.org", "Mobile": "9090909090", "Company": "Epsilon", "Channel": "Meta Ads", "Notes": "Budget confirmed"},
]

df = pd.DataFrame(rows)
df.to_excel("sample_leads.xlsx", index=False)
print(f"Wrote sample_leads.xlsx with {len(df)} rows.")
