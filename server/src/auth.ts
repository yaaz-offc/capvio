import type {Request,Response,NextFunction} from 'express';import jwt from 'jsonwebtoken';
export type Role='citizen'|'operator'|'verifier'|'admin';export interface Authed extends Request{user?:{id:string,role:Role}};
const secret=()=>{if(!process.env.JWT_SECRET||process.env.JWT_SECRET.length<32)throw Error('JWT_SECRET must be 32+ characters');return process.env.JWT_SECRET;};
export function sign(id:string,role:Role){return jwt.sign({id,role},secret(),{expiresIn:'7d'});}
export function guard(...roles:Role[]){return(req:Authed,res:Response,next:NextFunction)=>{try{const token=req.cookies?.capvio_token;if(!token)return res.status(401).json({error:'Please log in'});const value=jwt.verify(token,secret()) as {id:string,role:Role};if(roles.length&&!roles.includes(value.role))return res.status(403).json({error:'Not authorized'});req.user=value;next();}catch{return res.status(401).json({error:'Invalid session'});}}}
export function setCookie(res:Response,token:string){res.cookie('capvio_token',token,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',maxAge:604800000,path:'/'});}
