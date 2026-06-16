import re
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template

app = Flask(__name__)

def clean_html_to_text(html):
    """
    Converts HTML release note content into clean plain text.
    Maintains links in 'Link Text (URL)' format for readability, and strips all other HTML tags.
    """
    if not html:
        return ""
    # Convert anchor tags to text (url)
    text = re.sub(r'<a\s+(?:[^>]*?\s+)?href="([^"]+)"[^>]*>(.*?)</a>', r'\2 (\1)', html)
    # Strip all other HTML tags
    text = re.sub(r'<[^>]+>', '', text)
    # Replace common HTML entities
    text = text.replace('&nbsp;', ' ')
    text = text.replace('&amp;', '&')
    text = text.replace('&lt;', '<')
    text = text.replace('&gt;', '>')
    text = text.replace('&quot;', '"')
    text = text.replace('&#39;', "'")
    # Clean up multiple whitespaces
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def fetch_and_parse_feed():
    """
    Fetches the BigQuery Atom feed and parses it.
    Splits each daily entry by <h3> tags to isolate individual updates (Features, Issues, etc.).
    """
    url = 'https://docs.cloud.google.com/feeds/bigquery-release-notes.xml'
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'})
    
    with urllib.request.urlopen(req) as response:
        xml_data = response.read()
    
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    feed_updated = root.find('atom:updated', ns)
    feed_updated_val = feed_updated.text if feed_updated is not None else ""
    
    releases = []
    
    for entry in root.findall('atom:entry', ns):
        title_el = entry.find('atom:title', ns)
        updated_el = entry.find('atom:updated', ns)
        id_el = entry.find('atom:id', ns)
        link_el = entry.find('atom:link[@rel="alternate"]', ns)
        if link_el is None:
            link_el = entry.find('atom:link', ns)
            
        date_str = title_el.text if title_el is not None else "Unknown Date"
        updated_str = updated_el.text if updated_el is not None else ""
        entry_id = id_el.text if id_el is not None else ""
        entry_link = link_el.attrib.get('href', '') if link_el is not None else ""
        
        content_el = entry.find('atom:content', ns)
        content_html = content_el.text if content_el is not None else ""
        
        updates = []
        if content_html:
            # Split by <h3> tag to separate individual release items within the same entry/day
            parts = content_html.split('<h3>')
            for part in parts[1:]:
                if '</h3>' in part:
                    type_str, rest = part.split('</h3>', 1)
                    type_str = type_str.strip()
                    content_body = rest.strip()
                    content_text = clean_html_to_text(content_body)
                    
                    updates.append({
                        'type': type_str,
                        'content_html': content_body,
                        'content_text': content_text
                    })
        
        if not updates and content_html:
            content_text = clean_html_to_text(content_html)
            updates.append({
                'type': 'General',
                'content_html': content_html,
                'content_text': content_text
            })
            
        releases.append({
            'id': entry_id,
            'date': date_str,
            'updated': updated_str,
            'link': entry_link,
            'updates': updates
        })
        
    return {
        'updated': feed_updated_val,
        'releases': releases
    }

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    try:
        data = fetch_and_parse_feed()
        return jsonify(data)
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e)
        }), 500

@app.route('/api/health')
def health():
    return jsonify({'status': 'ok'})

if __name__ == '__main__':
    app.run(debug=True, port=5000)
