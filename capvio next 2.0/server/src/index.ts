import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Issue,Team,categories,statusValues } from './models.js';
import { evaluate,haversine } from './logic.js';
const app=express();app.use(cors({origin:process.env.CLIENT_URL||'http://localhost:5173'}));app.use(express.json({limit:'3mb'}));
const port=Number(process.env.PORT||4000);
const asyncRoute=(fn:any)=>(req:any,res:any,next:any)=>Promise.resolve(fn(req,res,next)).catch(next);
app.get('/api/health',(_req,res)=>res.json({ok:true,service:'CAPVIO NEXT',database:mongoose.connection.readyState===1?'connected':'disconnected'}));
app.get('/api/meta',(_req,res)=>res.json({categories,statusValues,zones:['Adyar','Velachery','Tambaram','Guindy','Sholinganallur','OMR','Other']}));
app.get('/api/issues',asyncRoute(async(req:any,res:any)=>{
 const filter:any={};if(req.query.status && req.query.status!=='All')filter.status=req.query.status;
 if(req.query.category && req.query.category!=='All')filter.category=req.query.category;
 if(req.query.zone && req.query.zone!=='All')filter.zone=req.query.zone;
 if(req.query.search)filter.$or=[{title:{$regex:String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),$options:'i'}},{location:{$regex:String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),$options:'i'}}];
 const issues=await Issue.find(filter).sort({createdAt:-1}).populate('teamId','name department zone').lean();res.json(issues);
}));
app.get('/api/teams',asyncRoute(async(_req:any,res:any)=>res.json(await Team.find().sort({name:1}).lean())));
app.get('/api/dashboard',asyncRoute(async(_req:any,res:any)=>{
 const [issues,teams]=await Promise.all([Issue.find().lean(),Team.find().lean()]);
 const counts:any={};const categoriesCount:any={};const zones:any={};
 issues.forEach(i=>{counts[i.status]=(counts[i.status]||0)+1;categoriesCount[i.category]=(categoriesCount[i.category]||0)+1;zones[i.zone]=(zones[i.zone]||0)+1;});
 res.json({total:issues.length,open:issues.filter(i=>!['Resolved'].includes(i.status)).length,resolved:counts.Resolved||0,critical:issues.filter(i=>i.priority==='Critical'&&i.status!=='Resolved').length,counts,categories:categoriesCount,zones,teams:teams.length,recent:issues.slice(0,5)});
}));
const issueSchema=z.object({title:z.string().trim().min(5).max(140),description:z.string().trim().min(12).max(2000),category:z.enum(categories),location:z.string().trim().min(3).max(180),zone:z.string().trim().min(2).max(70),reporter:z.string().trim().min(2).max(100).default('Citizen'),lat:z.number().min(-90).max(90).optional(),lng:z.number().min(-180).max(180).optional(),image:z.string().max(1500000).optional()});
app.post('/api/issues',asyncRoute(async(req:any,res:any)=>{
 const d=issueSchema.parse(req.body);const priority=evaluate(d.title,d.description,d.category);let duplicate:any=null;
 const candidates=await Issue.find({category:d.category,status:{$ne:'Resolved'},zone:d.zone}).limit(100).lean();
 duplicate=candidates.find(i=>(haversine({lat:d.lat,lng:d.lng},i.coords||{})<0.25) || (i.location.toLowerCase()===d.location.toLowerCase() && (i.title.toLowerCase().includes(d.title.toLowerCase().slice(0,12))||d.title.toLowerCase().includes(i.title.toLowerCase().slice(0,12)))));
 if(duplicate){ const parent=await Issue.findById(duplicate.duplicateOf||duplicate._id);if(parent){parent.supporters+=1;const p=evaluate(parent.title,parent.description,parent.category,parent.supporters);parent.priority=p.priority;parent.score=p.score;parent.reason=p.reason;parent.history.push({event:'Related report linked',actor:d.reporter,note:`Another report from ${d.location}`,at:new Date()});await parent.save();}}
 const issue=await Issue.create({...d,coords:{lat:d.lat,lng:d.lng},...priority,duplicateOf:duplicate?duplicate.duplicateOf||duplicate._id:null,history:[{event:'Report submitted',actor:d.reporter,note:'Awaiting department review',at:new Date()}]});
 res.status(201).json({issue,possibleDuplicate:duplicate?{id:String(duplicate._id),title:duplicate.title}:null});
}));
app.patch('/api/issues/:id/assign',asyncRoute(async(req:any,res:any)=>{
 const d=z.object({teamId:z.string(),actor:z.string().default('Coordinator')}).parse(req.body);
 const team=await Team.findById(d.teamId);if(!team)return res.status(404).json({error:'Team not found'});
 const issue=await Issue.findById(req.params.id);if(!issue)return res.status(404).json({error:'Issue not found'});
 if(issue.teamId && String(issue.teamId)!==String(team._id))await Team.findByIdAndUpdate(issue.teamId,{$inc:{workload:-1}});
 if(String(issue.teamId||'')!==String(team._id))team.workload+=1;await team.save();issue.teamId=team._id;issue.status='Assigned';issue.history.push({event:'Team assigned',actor:d.actor,note:team.name,at:new Date()});await issue.save();res.json(issue);
}));
app.patch('/api/issues/:id/status',asyncRoute(async(req:any,res:any)=>{
 const d=z.object({status:z.enum(statusValues),actor:z.string().default('Field Team'),note:z.string().max(700).default('')}).parse(req.body);
 const issue=await Issue.findById(req.params.id);if(!issue)return res.status(404).json({error:'Issue not found'});
 if(d.status==='Resolved'&&!d.note.trim())return res.status(400).json({error:'Resolution note required before closing.'});
 if(d.status==='Resolved')issue.resolutionNote=d.note;
 if(d.status==='Reopened')issue.citizenVerified=false;
 issue.status=d.status;issue.history.push({event:`Status: ${d.status}`,actor:d.actor,note:d.note,at:new Date()});await issue.save();res.json(issue);
}));
app.patch('/api/issues/:id/verify',asyncRoute(async(req:any,res:any)=>{
 const d=z.object({accepted:z.boolean(),actor:z.string().default('Citizen'),note:z.string().max(600).default('')}).parse(req.body);
 const issue=await Issue.findById(req.params.id);if(!issue)return res.status(404).json({error:'Issue not found'});
 if(issue.status!=='Resolved')return res.status(400).json({error:'Only resolved issues can be verified.'});
 issue.citizenVerified=d.accepted;if(!d.accepted)issue.status='Reopened';issue.history.push({event:d.accepted?'Resolution verified':'Resolution disputed',actor:d.actor,note:d.note,at:new Date()});await issue.save();res.json(issue);
}));
app.use((err:any,_req:any,res:any,_next:any)=>{if(err instanceof z.ZodError)return res.status(400).json({error:err.issues.map(i=>i.message).join('; ')});console.error(err);res.status(500).json({error:'Server error. Please check the API terminal.'});});
mongoose.connect(process.env.MONGODB_URI||'mongodb://127.0.0.1:27017/capvio_next').then(()=>app.listen(port,()=>console.log(`CAPVIO NEXT API: http://localhost:${port}`))).catch(e=>{console.error('MongoDB connection failed:',e.message);process.exit(1)});
