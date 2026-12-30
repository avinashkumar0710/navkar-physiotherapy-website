# Deploying the Navkar Physiotherapy Website

This is a static multi-page HTML/CSS/JS website with local images (`images/`), so it can be hosted for **free** in under 2 minutes on any static host:

## Option 1: Netlify Drop (Fastest, No CLI Needed)
1. Go to [https://app.netlify.com/drop](https://app.netlify.com/drop).
2. Drag and drop the entire `navkar-physiotherapy-website` folder onto the page.
3. Netlify will instantly publish it and give you a live HTTPS URL (you can connect a custom domain like `navkarphysioraipur.in` in Domain Settings).

## Option 2: GitHub Pages
1. Create a new GitHub repository and push the contents of `navkar-physiotherapy-website`.
2. Go to **Settings > Pages**, choose the `main` branch and `/ (root)` folder, and click **Save**.

## Option 3: Vercel
1. Install Vercel CLI (`npm i -g vercel`) or import the GitHub repo at [https://vercel.com](https://vercel.com).
2. Run `vercel --prod` inside the `navkar-physiotherapy-website` folder.
